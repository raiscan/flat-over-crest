/** The pit wall. Turn the garage knobs on the left. The timekeeper keeps his own copy on the right. */
import type { Adjustment, Lap, Practice } from '../../game/practice.ts';
import { EXAM, classOf } from '../../shared/privateer/events.ts';
import { nameOf, type Motor } from '../../shared/privateer/motor.ts';
import { LOOPS, SPARE_MILE } from '../../shared/privateer/track.ts';
import { Prompts, pageHead, type Ctx, type Screen } from '../core.ts';
import { css } from '../css.ts';
import { add, clear, h, toggle, type Child } from '../dom.ts';
import { stageTime } from '../format.ts';
import type { NavInput } from '../types.ts';
import { wants } from './events.ts';
import { Rows, foot, star, type Line, type Row, type Shell } from './kit.ts';
import { controls, fittings, systems } from './workshop.ts';

const settings = (sh: Shell, m: Motor, changed: () => void) =>
  [...fittings(sh, m, changed), ...controls(sh, m, changed, true), ...systems(sh, m, changed, true)];
const basic = (id: string) => id === 'tyres' || id === 'springs' || id === 'gears';
const text = (v: Child) => typeof v === 'string' ? v : v ? v.textContent : '';

export class ClubPause implements Screen {
  readonly el: HTMLElement; private sh: Shell; private rows: Rows; private prompts: Prompts;
  private note = h('div', 'club-note'); private times = h('div', 'club-times'); private details = h('div', 'club-detail');
  private selected = -1; private knobs: string[] = [];
  constructor(private ctx: Ctx, private visit: Practice, private drive: () => void) {
    this.sh = { ctx, book: ctx.host.privateer.book, go() {}, line() {}, changed() {}, show() {}, renew() {} };
    this.prompts = new Prompts(ctx);
    this.rows = new Rows(ctx, {
      focus: () => { this.select(-1); },
      ok: l => { if (l.ok) l.ok(); else if (l.turn) this.rows.turn(1); },
    });
    const book = h('div', 'club-book rise', h('div', 'club-title', 'Laps this visit', h('small', '', star(), ' Best on each road')),
      h('div', 'club-grid labels', ...['Road', 'Time', 'Tyres', 'Springs', 'Gearing'].map(t => h('span', '', t))), this.times, this.details);
    this.el = h('div', 'foc-screen foc-priv alone club-pause', h('div', 'foc-shade wide'),
      h('div', 'foc-safe', pageHead(SPARE_MILE.name, this.note), h('div', 'pv-holder', this.rows.el, book), this.prompts.el));
  }

  /** A sale or a start in another window makes even a free turn of a knob too much. */
  private here() {
    const book = this.sh.book;
    if (!book.look() && book.motor === this.visit.motor && book.on && !book.event) return true;
    this.ctx.host.quit(); this.ctx.toast('The book changed in another window.'); return false;
  }
  private resume(pits = false) {
    if (!this.here()) return;
    if (pits || this.visit.dirty) this.ctx.host.resetCar();
    this.drive();
  }
  private use(setup: Adjustment) {
    if (!this.here()) return;
    this.visit.use(setup); this.sh.book.save(); this.draw(); this.rows.at('drive');
  }
  private draw() {
    const p = this.visit, m = p.motor, changed = () => { p.dirty = true; this.draw(); };
    const all = settings(this.sh, m, changed);
    const controls: Line[] = [];
    for (const row of all) if ('id' in row && (row.turn || basic(row.id))) {
      const turn = row.turn;
      controls.push({ id: row.id, k: row.k, v: row.v, cls: row.cls, turn: turn && (d => this.here() && turn(d)) });
    }
    this.knobs = controls.slice(3).map(l => l.id);
    const list: Row[] = [
      { head: p.loop.name, right: 'Free practice' },
      { id: 'drive', k: p.dirty ? 'From the pits' : 'Carry on', ok: () => this.resume() },
      ...(!p.dirty ? [{ id: 'pits', k: 'Back to the pits', ok: () => this.resume(true) }] : []),
      { id: 'leave', k: 'Leave the track', ok: () => this.ctx.host.quit() },
      { head: 'Set-up', right: nameOf(m.id) },
      ...(p.altered ? [{ id: 'undo', k: 'As I arrived', v: 'Undo changes', ok: () => this.use(p.original) }] : []),
      ...controls, { head: 'More' },
      { id: 'photo', k: 'Photo mode', ok: () => this.ctx.open('photo', true) },
      { id: 'options', k: 'Options', ok: () => this.ctx.open('options', true) },
      { id: 'howto', k: 'How to drive', ok: () => this.ctx.open('howto', true) },
    ];
    this.note.textContent = 'This set-up goes home with you.';
    this.rows.set(list);
  }

  private motor(lap: Lap): Motor { return { ...this.visit.motor, knobs: undefined, ...lap.setup }; }
  private book() {
    clear(this.times);
    const p = this.visit;
    if (!p.laps.length) for (const loop of LOOPS) this.times.appendChild(h('div', 'club-grid blank', h('span', '', loop.name), h('span', '', '–:––.––')));
    for (let i = 0; i < p.laps.length; i++) {
      const lap = p.laps[i], values = fittings(this.sh, this.motor(lap), () => {});
      const button = h('button', 'club-grid', h('span', '', lap.loop.name, p.best(lap) ? star() : null), h('b', '', stageTime(lap.time)), ...values.map(l => h('span', '', l.v)));
      button.type = 'button'; button.addEventListener('click', () => this.select(i)); this.times.appendChild(button);
    }
  }
  private select(index: number) {
    this.selected = index;
    toggle(this.rows.el, 'dimmed', index >= 0);
    for (let i = 0; i < this.times.children.length; i++) toggle(this.times.children[i], 'picked', index === i);
    clear(this.details);
    const { laps, test } = this.visit, lap = laps[index];
    if (lap) {
      this.times.children[index].scrollIntoView?.({ block: 'nearest' });
      const put = h('button', 'pv-press', 'Use this set-up'); put.type = 'button'; put.addEventListener('click', () => this.use(lap.setup));
      const knobs = settings(this.sh, this.motor(lap), () => {}).filter((l): l is Line => 'id' in l && this.knobs.includes(l.id));
      add(this.details, [h('b', '', lap.loop.name + ' · ' + stageTime(lap.time)), put, h('p', '', knobs.map(l => text(l.k) + ' ' + text(l.v)).join('  ·  '))]);
    } else if (test) {
      const cls = classOf(test.id), units = this.ctx.settings().units;
      add(this.details, [h('b', '', EXAM[test.id][0]), h('p', '', wants(cls, test, units)), h('p', '', star(), ' ' + wants(cls, test, units, true) + ' for distinction')]);
    } else if (!laps.length) this.details.textContent = 'The clock starts at the line.';
    this.refresh();
  }
  enter() {
    if (!this.here()) return;
    this.book(); this.draw(); this.rows.at('drive');
  }
  refresh() {
    const line = this.rows.line, lap = this.selected >= 0;
    this.prompts.set([...foot({ up: 'Move', left: !lap && !!line?.turn && 'Change', ok: lap ? 'Use this set-up' : !!line?.ok && 'Choose', back: lap ? 'Set-up' : this.visit.dirty ? 'From the pits' : 'Carry on' }),
      ...(!lap && this.visit.laps.length ? [{ nav: 'tabR' as const, label: 'Lap book' }] : [])]);
  }
  nav(input: NavInput) {
    if (input === 'start') { this.resume(); return; }
    const { laps } = this.visit;
    if ((input === 'tabL' || input === 'tabR') && laps.length) { this.select(this.selected < 0 ? 0 : -1); return; }
    if (this.selected >= 0) {
      if (input === 'ok') this.use(laps[this.selected].setup);
      else if (input === 'back' || input === 'left') this.select(-1);
      else if (input === 'up' || input === 'down') this.select((this.selected + laps.length + (input === 'up' ? -1 : 1)) % laps.length);
    } else if (input === 'back') this.resume();
    else this.rows.nav(input);
  }
}

export const CLUB_CSS = css`
.club-pause .club-note { color: var(--ink); font-size: 28u; letter-spacing: .01em; }
.club-pause .pv-rows.dimmed .pv-row.is-focus { background: #f6d16866; }
.club-book { position: absolute; left: var(--by); top: 0; width: min(1050u, calc(100% - var(--by))); max-height: 100%; display: flex; flex-direction: column; background: rgba(11,13,14,.93); border-top: 3u solid var(--ink); padding: 22u 28u; pointer-events: auto; }
.club-title { font: 600 44u/1 'FOC Cond',sans-serif; display: flex; align-items: center; justify-content: space-between; margin-bottom: 18u; }
.club-title small { font-size: 26u; color: var(--sig); }
.club-book svg { display: inline-block; width: 24u; height: 24u; color: var(--sig); vertical-align: middle; margin-left: 6u; }
.club-times { overflow-y: auto; min-height: 0; touch-action: pan-y; }
.club-grid { width: 100%; display: grid; grid-template-columns: 1fr .92fr 1.13fr 1.1fr 1.1fr; align-items: center; padding: 13u 12u; gap: 9u; border-bottom: var(--hairline) solid var(--hair); text-align: left; font: 500 29u/1.1 'FOC Cond',sans-serif; font-variant-numeric: tabular-nums; }
.club-grid b { font-weight: 600; }
.club-grid.labels { color: var(--sig); text-transform: uppercase; letter-spacing: .1em; font-size: 21u; }
.club-grid.blank { color: var(--dim); }
button.club-grid:hover { background: #ffffff22; }
button.club-grid.picked { background: var(--sig); color: #17160f; }
.club-grid.picked svg { color: inherit; }
.club-detail { padding: 18u 10u 0; font-size: 24u; line-height: 1.32; }
.club-detail:empty { display: none; }
.club-detail b { font: 600 34u/1.3 'FOC Cond',sans-serif; }
.club-detail button { margin-left: 24u; }
.club-detail p { margin: 5u 0; }
.foc.compact .club-pause .club-note { font-size: 22u; }
.foc.compact .club-book { padding: 14u 16u; }
.foc.compact .club-title { font-size: 34u; margin-bottom: 9u; }
.foc.compact .club-title small { font-size: 22u; }
.foc.compact .club-grid { padding: 8u 6u; font-size: 24u; }
.foc.compact .club-grid.labels { font-size: 18u; }
.foc.compact .club-detail { padding-top: 10u; font-size: 20u; }
`;
