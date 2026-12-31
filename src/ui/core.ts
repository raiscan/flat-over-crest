/** What every screen shares: the context, the prompt bar and the two kinds of list. */

import type { HillRide } from './climb.ts';
import type { Portrait } from './portrait.ts';
import type { CarId, PlaceId, RaceKind, Settings, StageSpec, TyreId } from '../contracts.ts';
import type { InputDevice, NavInput, PadMove, PadSigns, UIHost, UIScreen } from './types.ts';
import { add, clear, h, setText, toggle, type Child } from './dom.ts';
import { emblem, icon, type IconName } from './glyphs.ts';
import type { Series } from './shields.ts';

export interface Screen {
  readonly el: HTMLElement;
  nav(input: NavInput): void;
  /** called each time the screen is shown */
  enter?(): void;
  leave?(next: UIScreen): void;
  /** the place this screen is looking at, for the host's camera */
  place?(): PlaceId | null;
  /** the device changed: redraw prompts */
  refresh?(): void;
  /** what to read out here, if it is not simply the thing with the focus and the line about it (aloud.ts) */
  says?(): string[];
}

/** an event that is about to begin */
export interface Plan {
  spec: StageSpec;
  go(): void;
  /** what it belongs to, instead of the name of the place: "Village Cup, road 1 of 3" */
  over?: string;
  /** who is raced against */
  against?: string;
  /** the only car that may be driven here */
  car?: CarId;
  /** A short hill has its own bike and rider help. */
  ride?: HillRide;
  /** where Back leads after a run has ended here; otherwise it is wherever one came from */
  from?: UIScreen;
}

export interface Ctx {
  readonly host: UIHost;
  readonly root: HTMLElement;
  device: InputDevice;
  /** what stands on the buttons of the controller */
  signs: PadSigns;
  /** go to a menu screen; `remember` keeps the current one to come back to */
  open(screen: UIScreen, remember?: boolean): void;
  /** back to the screen that opened this one */
  back(): void;
  settings(): Settings;
  /** change settings through a function on a copy */
  change(edit: (s: Settings) => void): void;
  toast(text: string): void;
  /** a page has changed by itself: there may be something new to read out */
  look(): void;
  /** the menus are open in the middle of a run */
  racing(): boolean;
  /** the stage the player is about to drive, as far as anyone knows: the last one looked at, otherwise the first without a medal */
  mind(): StageSpec;
  consider(spec: StageSpec): void;
  /** the player has just chosen tyres for a road that asks for these: the team leaves them on, right or wrong */
  insist(road: TyreId): void;
  /** just before the start: tyres left over from another kind of road come off. Nobody has to remember that */
  suit(spec: StageSpec): void;
  /** the cars that can be chosen now: in the career those of the licence */
  /** those that can be taken now; `kind`: those that may go there */ cars(kind?: RaceKind): readonly CarId[];
  /** what a car is looked for, where that is settled already: on the way to a road, alone or together. null: the garage asks */ bound(): RaceKind | 'any' | null;
  /** takes the car that was driven last on roads like this one, if the chosen one may not go there */ seat(spec: StageSpec): void;
  /** the last page before an event: car, set-up and help, and then Go! */
  ready(plan: Plan): void;
  /** feed a navigation input as if a key had been pressed (prompts clicked with the mouse) */
  press(input: NavInput): void;
  /** the player's own car, as it stood in the garage a moment ago */
  readonly portrait: Portrait;
  /** the game has just been opened, and its first scenery is still on its way */
  arriving: boolean;
}

// ------------------------------------------------------------------------------------------------ prompts

export interface PromptDef {
  nav: NavInput; /** the other key of the two that do this: both shoulders */ pair?: NavInput;
  label: string;
  /** 'keys': only a hint for keyboard and controller (the thing itself can be clicked); 'pointer': only for mouse and touch */
  only?: 'keys' | 'pointer';
  /** held down instead of pressed: this key, this button of a controller (the host listens to those), and what holding it on the screen does */
  hold?: { key: string; button: Button; press: (on: boolean) => void };
}

/** prompts that merely say how to move about: pointless when the player can click what they mean */
const KEY_HINTS = new Set(['Choose', 'Change', 'Move', 'Stage', 'Page', 'Speed']);

/** what stands on each button, by what the button does. A colon: that sign is drawn */
type Button = Exclude<PadMove, 'left' | 'right' | 'up' | 'down'>;
const SHAPES: Record<Button, string> = { hand: ':cross', back: ':circle', gearUp: ':circle', gearDown: ':square', camera: ':triangle', look: 'L1', horn: 'R1', brake: 'L2', go: 'R2', road: 'Create', menu: 'Options' };
const SIGN: Record<PadSigns, Record<Button, string>> = {
  letters: { hand: 'A', back: 'B', gearUp: 'B', gearDown: 'X', camera: 'Y', look: 'LB', horn: 'RB', brake: 'LT', go: 'RT', road: 'View', menu: 'Menu' },
  shapes: SHAPES, older: { ...SHAPES, road: 'Share' },
  turned: { hand: 'B', back: 'A', gearUp: 'A', gearDown: 'Y', camera: 'X', look: 'L', horn: 'R', brake: 'ZL', go: 'ZR', road: '\u2212', menu: '+' },
  plain: { hand: ':check', back: ':leave', gearUp: ':up', gearDown: ':down', camera: ':camera', look: ':eye', horn: ':horn', brake: 'Brake', go: 'Go', road: ':reset', menu: ':pause' },
};
export function padKey(signs: PadSigns, button: Button): HTMLElement {
  const sign = SIGN[signs][button];
  return sign[0] === ':' ? h('span', 'foc-key pad drawn', icon(sign.slice(1) as IconName)) : h('span', 'foc-key pad' + (sign.length > 1 ? ' wide' : ''), sign);
}

const NAV_BUTTON: Partial<Record<NavInput, Button>> = { ok: 'hand', back: 'back', start: 'menu', tabL: 'look', tabR: 'horn', way: 'camera' };
const KEY_GLYPH: Partial<Record<NavInput, string>> = { ok: 'Enter', back: 'Esc', start: 'Esc', tabL: 'Q', tabR: 'E', way: 'Y' };

/** the drawn key or button for an input on the current device */
export function keyGlyph(ctx: Ctx, nav: NavInput, navB?: NavInput): HTMLElement {
  const pad = ctx.device === 'gamepad', button = NAV_BUTTON[nav];
  if (button) return pad ? padKey(ctx.signs, button) : h('span', 'foc-key', KEY_GLYPH[nav]!);
  const key = h('span', 'foc-key' + (pad ? ' pad wide' : ''));
  key.appendChild(icon(nav as 'left' | 'right' | 'up' | 'down'));
  if (navB) key.appendChild(icon(navB as 'left' | 'right' | 'up' | 'down'));
  return key;
}

/** The row of prompts at the foot of a screen. Each one can be clicked or tapped. */
export class Prompts {
  readonly el: HTMLElement;
  private defs: PromptDef[] = [];
  constructor(private ctx: Ctx, cls = '') { this.el = h('div', 'foc-prompts ' + cls); }
  set(defs: PromptDef[]): void { this.defs = defs; this.draw(); }
  /** The finger may slide off, and the row may be drawn anew meanwhile (another device): the page says when it is lifted. */
  private holds(el: HTMLElement, press: (on: boolean) => void): void {
    const deaf = (e: Event) => e.stopPropagation(); // another button may have moved under the finger: lifting it is no click there
    el.classList.add('hold');
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('click', e => e.stopPropagation());
    el.addEventListener('pointerdown', e => {
      const id = e.pointerId, ends = ['pointerup', 'pointercancel'] as const, up = (l: PointerEvent) => { if (l.pointerId !== id) return; for (const end of ends) window.removeEventListener(end, up, true); press(false); window.addEventListener('click', deaf, true); setTimeout(() => window.removeEventListener('click', deaf, true), 60); };
      for (const end of ends) window.addEventListener(end, up, true);
      press(true);
    });
  }
  draw(): void {
    clear(this.el);
    for (const d of this.defs) {
      // left and right (or up and down) are one action: show both arrows on one key
      const pair = d.nav === 'left' ? 'right' : d.nav === 'up' ? 'down' : undefined;
      const only = d.only ?? (KEY_HINTS.has(d.label) ? 'keys' : '');
      const b = h('button', 'foc-prompt' + (only ? ' ' + only : ''), d.hold ? this.ctx.device === 'gamepad' ? padKey(this.ctx.signs, d.hold.button) : h('span', 'foc-key', d.hold.key) : keyGlyph(this.ctx, d.nav, pair), d.pair ? keyGlyph(this.ctx, d.pair) : null, h('span', '', d.label));
      b.type = 'button';
      if (d.hold) this.holds(b, d.hold.press); else b.addEventListener('click', e => { e.stopPropagation(); this.ctx.press(d.nav); });
      this.el.appendChild(b);
    }
  }
}

/** top line of a page: emblem, where we are */
export function pageHead(where: string, right?: Child): HTMLElement {
  const label = h('div', 'foc-label where');
  const parts = where.split(' / ');
  parts.forEach((p, i) => {
    if (i === parts.length - 1) label.appendChild(h('b', '', p));
    else add(label, [p + '  /  ']);
  });
  return h('div', 'foc-head rise', emblem(), label, right ?? null);
}

// ------------------------------------------------------------------------------------------------ the big list

export interface BigItem { name: string; blurb: string; act: () => void; /** asked before it is done */ sure?: string; /** the shields that are shown while it is chosen */ shields?: Series[] }

export class BigList {
  readonly el: HTMLElement;
  readonly blurb: HTMLElement;
  private mark: HTMLElement;
  private rows: HTMLElement[] = [];
  /** this one has been asked */ private asked = -1;
  /** whoever wants to know what is chosen now */ chosen: ((item: BigItem) => void) | null = null;
  index = 0;
  constructor(private ctx: Ctx, private items: BigItem[], small = false) {
    this.el = h('div', 'foc-list' + (small ? ' small' : items.length > 8 ? ' many most full' : items.length > 7 ? ' many most' : items.length > 6 ? ' many' : ''));
    this.mark = h('div', 'mark');
    this.el.appendChild(this.mark);
    this.blurb = h('p', 'foc-blurb rise');
    items.forEach((it, i) => {
      const row = h('button', 'foc-item rise', h('span', 'idx', String(i + 1).padStart(2, '0')), h('span', 'name foc-shadow', it.name));
      row.type = 'button';
      row.style.setProperty('--i', String(i + 1));
      row.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.focus(i, false); });
      row.addEventListener('click', () => { this.focus(i, false); this.press(); });
      this.rows.push(row);
      this.el.appendChild(row);
    });
    this.blurb.style.setProperty('--i', String(items.length + 1));
    this.focus(0, false);
  }
  focus(i: number, sound = true): void {
    const n = this.items.length;
    i = (i + n) % n;
    if (sound && i !== this.index) this.ctx.host.sound('move');
    if (i !== this.asked) this.ask(-1);
    this.index = i;
    this.rows.forEach((r, k) => toggle(r, 'is-focus', k === i));
    this.mark.style.transform = `translateY(calc(var(--row)*${i} + (var(--row) - var(--mark))/2 + var(--u)*3))`;
    this.blurb.textContent = this.items[i].blurb; this.chosen?.(this.items[i]);
  }
  private ask(i: number): void {
    for (const k of [this.asked, i]) if (k >= 0) { this.rows[k].lastChild!.textContent = k === i ? this.items[k].sure! : this.items[k].name; toggle(this.rows[k], 'asked', k === i); }
    this.asked = i;
  }
  private press(): void {
    const it = this.items[this.index]; if (it.sure && this.asked !== this.index) { this.ctx.host.sound('move'); this.ask(this.index); return; }
    this.ask(-1); this.ctx.host.sound('select'); it.act();
  }
  nav(input: NavInput): boolean {
    if (input === 'up') this.focus(this.index - 1);
    else if (input === 'down') this.focus(this.index + 1);
    else if (input === 'ok') this.press();
    else return false;
    return true;
  }
}

// ------------------------------------------------------------------------------------------------ what next

/** the things to do next, side by side at the foot of a page */
export class ActionBar {
  readonly el = h('div', 'foc-actions rise');
  private items: { act: () => void; el: HTMLElement }[] = [];
  private index = 0;
  constructor(private ctx: Ctx) {}
  get selected(): (() => void) | undefined { return this.items[this.index]?.act; }
  set(actions: { label: string; act: () => void }[], focus = 0): void {
    clear(this.el);
    this.items = actions.map(({ label, act }, i) => {
      const el = h('button', 'foc-action', label); el.type = 'button';
      el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.focus(i); });
      el.addEventListener('click', () => { this.focus(i); this.ctx.host.sound('select'); act(); });
      this.el.appendChild(el); return { act, el };
    });
    this.index = -1; this.focus(focus);
  }
  private focus(i: number): void {
    const n = this.items.length; i = (i + n) % n;
    if (this.index >= 0 && i !== this.index) this.ctx.host.sound('move');
    this.index = i; this.items.forEach((a, k) => toggle(a.el, 'is-focus', k === i));
  }
  nav(input: NavInput): boolean {
    if (input === 'left' || input === 'up') this.focus(this.index - 1);
    else if (input === 'right' || input === 'down') this.focus(this.index + 1);
    else if (input === 'ok') { this.ctx.host.sound('select'); this.items[this.index]?.act(); }
    else return false;
    return true;
  }
}

// ------------------------------------------------------------------------------------------------ form rows

export interface FormRow {
  label: string;
  /** one line of help shown under the form while the row has the focus */
  help?: string;
  /** a value that left and right change */
  value?: () => string;
  step?: (dir: -1 | 1) => void;
  /** 0..1, drawn as a bar beside the value */
  meter?: () => number;
  /** an action row: OK does this */
  act?: () => void;
  /** swatches to choose from: colours, the current one, and what a choice does */
  swatches?: { colours: string[]; /** how a colour is drawn, if it is more than a colour */ look?: (c: string) => string; current: () => string; pick: (c: string) => void; /** the name of the chosen one, written beside them */ name?: () => string; cls?: string };
  /** one mark per choice (the cars in the garage): which is lit, a class for each, and what a click does. Left and right use step */
  marks?: { cls: string[]; current: () => number; pick: (i: number) => void };
  /** true while the row should not be there at all */
  hidden?: () => boolean;
  /** a typed value */
  input?: { get: () => string; set: (v: string) => void; max: number };
  /** extra space above (start of a new group) */
  gap?: boolean;
}

export class Form {
  readonly el: HTMLElement;
  readonly note: HTMLElement;
  private rowEls: HTMLElement[] = [];
  private updaters: (() => void)[] = [];
  private inputs: (HTMLInputElement | null)[] = [];
  index = 0;
  typing = false;
  constructor(private ctx: Ctx, private rows: FormRow[]) {
    this.el = h('div', 'foc-form');
    this.note = h('p', 'foc-note rise');
    rows.forEach((r, i) => this.build(r, i));
    this.note.style.setProperty('--i', String(rows.length + 2));
    this.focus(0, false);
  }
  private build(r: FormRow, i: number): void {
    const row = h('div', 'foc-row rise' + (r.act && !r.value ? ' act' : '') + (r.gap ? ' gap' : '') + (r.marks ? ' choices' : ''));
    row.style.setProperty('--i', String(i + 2));
    const label = row.appendChild(h('span', 'k', r.label));
    this.updaters.push(() => setText(label, r.label));
    let input: HTMLInputElement | null = null;
    if (r.swatches) {
      const sw = r.swatches, box = h('div', 'foc-swatches' + (sw.cls ? ' ' + sw.cls : ''));
      const els = sw.colours.map(c => {
        const b = h('button', 'foc-swatch'); b.type = 'button'; b.style.background = sw.look?.(c) ?? c;
        b.addEventListener('click', e => { e.stopPropagation(); this.focus(i, false); sw.pick(c); this.ctx.host.sound('move'); this.update(); });
        box.appendChild(b);
        return b;
      });
      const name = sw.name ? h('span', 'txt name', '') : null;
      this.updaters.push(() => {
        const cur = sw.current().toLowerCase(); els.forEach((b, k) => toggle(b, 'on', sw.colours[k].toLowerCase() === cur));
        if (name) { const t = sw.name!(); if (name.textContent !== t) name.textContent = t; }
      });
      if (name) row.appendChild(h('div', 'v', box, name)); else row.appendChild(box);
    } else if (r.marks) {
      // One line of sixteen, or two eights on a phone: the page with the chosen one on it.
      const mk = r.marks, n = mk.cls.length, size = 16, box = h('div', 'foc-marks'), count = h('span', 'position');
      const pick = (k: number) => { this.focus(i, false); if (mk.current() !== k) { mk.pick(k); this.ctx.host.sound('move'); } this.update(); };
      const arrow = (dir: -1 | 1) => {
        const b = h('button', 'chev', icon(dir < 0 ? 'left' : 'right')); b.type = 'button';
        b.setAttribute('aria-label', dir < 0 ? 'Previous machine' : 'Next machine');
        b.addEventListener('click', e => { e.stopPropagation(); pick((mk.current() + dir + n) % n); });
        return b;
      };
      const els = mk.cls.map((c, k) => {
        const b = h('button', 'foc-mark ' + c, icon(c.includes('lock') ? 'lock' : c.includes('star') ? 'star' : 'dot')); b.type = 'button';
        b.addEventListener('click', e => { e.stopPropagation(); pick(k); });
        box.appendChild(b);
        return b;
      });
      this.updaters.push(() => {
        const cur = mk.current(), page = Math.max(0, Math.floor(cur / size));
        setText(count, `${cur + 1} / ${n}`);
        els.forEach((b, k) => { b.hidden = Math.floor(k / size) !== page; toggle(b, 'on', k === cur); });
      });
      row.append(count, h('div', 'v', arrow(-1), box, arrow(1)));
    } else if (r.input) {
      const def = r.input;
      input = h('input', 'foc-input');
      input.type = 'text'; input.maxLength = def.max; input.spellcheck = false; input.autocomplete = 'off';
      input.setAttribute('aria-label', r.label);
      input.addEventListener('input', () => { def.set(input!.value); });
      input.addEventListener('focus', () => { this.typing = true; this.focus(i, false); });
      input.addEventListener('blur', () => { this.typing = false; this.update(); });
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === 'Escape' || e.key === 'ArrowDown' || e.key === 'ArrowUp') { input!.blur(); e.preventDefault(); }
        e.stopPropagation();
      });
      const el = input;
      this.updaters.push(() => { if (document.activeElement !== el) el.value = def.get(); });
      row.appendChild(h('div', 'v', el));
    } else if (r.value) {
      const txt = h('span', 'txt', '');
      const v = h('div', 'v');
      if (r.step) {
        const l = h('button', 'chev', icon('left')), rr = h('button', 'chev', icon('right'));
        l.type = rr.type = 'button';
        l.addEventListener('click', e => { e.stopPropagation(); this.focus(i, false); this.step(-1); });
        rr.addEventListener('click', e => { e.stopPropagation(); this.focus(i, false); this.step(1); });
        if (r.meter) {
          const bar = h('i'), m = h('div', 'foc-meter', bar), meter = r.meter;
          txt.className = 'pct';
          add(v, [l, m, rr, txt]);
          this.updaters.push(() => { bar.style.transform = `scaleX(${meter().toFixed(3)})`; });
        } else add(v, [l, txt, rr]);
      } else add(v, [txt]);
      const value = r.value;
      this.updaters.push(() => { const t = value(); if (txt.textContent !== t) txt.textContent = t; });
      row.appendChild(v);
    }
    this.inputs.push(input);
    row.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.focus(i, false); });
    row.addEventListener('click', () => {
      this.focus(i, false);
      if (r.act) { this.ctx.host.sound('select'); r.act(); this.update(); }
      else if (input) input.focus();
      else if (r.step && this.ctx.device === 'touch') this.step(1);
    });
    if (r.hidden) { const hidden = r.hidden; this.updaters.push(() => { const off = hidden(); if ((row.style.display === 'none') !== off) row.style.display = off ? 'none' : ''; }); }
    this.rowEls.push(row);
    this.el.appendChild(row);
  }
  update(): void { for (const u of this.updaters) u(); }
  private shown(i: number): boolean { const r = this.rows[i]; return !(r.hidden && r.hidden()); }
  /** the next row that is there, going up or down from the focus and round the ends */
  private move(dir: -1 | 1): void {
    const n = this.rows.length;
    let i = this.index;
    for (let k = 0; k < n; k++) { i = (i + dir + n) % n; if (this.shown(i)) break; }
    this.focus(i);
  }
  focus(i: number, sound = true): void {
    const n = this.rows.length;
    i = (i + n) % n;
    for (let k = 0; k < n && !this.shown(i); k++) i = (i + 1) % n;
    if (sound && i !== this.index) this.ctx.host.sound('move');
    this.index = i;
    this.rowEls.forEach((r, k) => toggle(r, 'is-focus', k === i));
    this.note.textContent = this.rows[i].help ?? '';
    this.update();
  }
  private step(dir: -1 | 1): void {
    const r = this.rows[this.index];
    if (r.swatches) {
      const cs = r.swatches.colours, cur = r.swatches.current().toLowerCase();
      let k = cs.findIndex(c => c.toLowerCase() === cur);
      k = k < 0 ? 0 : (k + dir + cs.length) % cs.length;
      r.swatches.pick(cs[k]);
    } else if (r.step) r.step(dir);
    else return;
    this.ctx.host.sound('move');
    this.update();
  }
  nav(input: NavInput): boolean {
    const r = this.rows[this.index];
    if (input === 'up') this.move(-1);
    else if (input === 'down') this.move(1);
    else if (input === 'left') this.step(-1);
    else if (input === 'right') this.step(1);
    else if (input === 'ok') {
      if (r.act) { this.ctx.host.sound('select'); r.act(); this.update(); }
      else if (this.inputs[this.index]) { const el = this.inputs[this.index]!; el.focus(); el.select(); }
      else this.step(1);
    } else return false;
    return true;
  }
}

/** next value in a list, wrapping round */
export function cycle<T>(list: readonly T[], current: T, dir: -1 | 1): T {
  const i = list.indexOf(current);
  return list[((i < 0 ? 0 : i) + dir + list.length) % list.length];
}
