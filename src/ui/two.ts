/** Two players in one house: the page they meet on, before a race and after it. One of them is just learning to read. */

import { bodyFor } from '../gfx/monsters/rack.ts';
import { CAR_SPEC, type StageSpec } from '../contracts.ts';
import type { Reward } from '../shared/prizes.ts';
import type { NavInput, TwoSide, TwoView } from './types.ts';
import { BigList, Prompts, pageHead, type Ctx, type Screen } from './core.ts';
import { shedDoor, showDoor } from './shed.ts';
import { roseLine } from './roses.ts';
import { css } from './css.ts';
import { Payout, PurseTag } from './cups.ts';
import { add, h, setText, toggle } from './dom.ts';
import { PLACE_NAME, stageTime } from './format.ts';
import { icon } from './glyphs.ts';
import { Shots, Way } from './stages.ts';

export const TWO_CSS = css`
.foc-two .body { position: absolute; left: 0; bottom: 96u; width: 620u; }
.foc-two .foc-blurb { display: none; }
.foc-two .head { position: absolute; left: 0; top: 104u; }
.foc-two .head .foc-h1 { font-size: 150u; }
.foc-two .head.won .foc-h1 { color: var(--sig); }
.foc-two .head p { margin-top: 16u; font: 500 44u/1.1 'FOC Cond', sans-serif; letter-spacing: .02em; }
.foc-two .foc-item.off { opacity: .35; }
.foc-two .foc-earned { position: absolute; left: 0; top: 346u; flex-direction: row; align-items: center; --coin: 56u; --cup: 78u; --word: 44u; } .foc-two .foc-earned .cup { gap: 14u; white-space: nowrap; } .foc-two .foc-earned .pay { gap: 6u; }
.foc-two .foc-earned.pair { gap: 16u; --coin: 44u; --cup: 58u; --word: 36u; } .foc-two .foc-earned.pair .cup span { display: none; }
.foc.compact .foc-two .foc-earned { top: 190u; --coin: 38u; --cup: 46u; --word: 28u; } .foc.compact .foc-two .foc-earned .pay { gap: 4u; } .foc.compact .foc-two .foc-earned.pair { gap: 10u; --coin: 27u; --cup: 34u; --word: 21u; }
.foc-two .seats { position: absolute; right: 0; top: 104u; width: 900u; display: grid; grid-template-columns: 1fr 1fr; gap: 28u; }
.foc-two .seat { position: relative; height: 268u; padding: 24u 28u; background: rgba(8,10,11,.74); border-bottom: 7u solid var(--faint); }
.foc-two .seat.is-ready { border-bottom-color: var(--good); }
.foc-two .seat .who { font: 600 34u/1 'FOC Cond', sans-serif; letter-spacing: .14em; text-transform: uppercase; color: var(--sig); }
.foc-two .seat .car { font: 600 76u/1 'FOC Cond', sans-serif; text-transform: uppercase; margin-top: 14u; white-space: nowrap; }
.foc-two .seat.truck .car { font-size: 53u; margin-top: 8u; }
.foc-two .seat .shell { font: 600 32u/1 'FOC Cond', sans-serif; margin-top: 3u; white-space: nowrap; }
.foc.compact .foc-two .seat.truck .car { font-size: 37u; margin-top: 5u; }
.foc.compact .foc-two .seat .shell { font-size: 24u; }
.foc-two .seat .car.gold { background: linear-gradient(100deg, #b97a1b, #f3c64f 34%, #fff8d2 52%, #e2a53a 78%); -webkit-background-clip: text; background-clip: text; color: transparent; }
.foc-two .seat .time { position: absolute; left: 28u; bottom: 22u; font: 600 60u/1 'FOC Cond', sans-serif; }
.foc-two .seat .wins { position: absolute; right: 26u; top: 16u; font: 700 104u/1 'FOC Cond', sans-serif; }
.foc-two .seat.empty { border: 3u dashed var(--faint); background: rgba(8,10,11,.5); }
.foc-two .seat.empty .car { color: var(--dim); font-size: 54u; }
.foc-two .stamp { position: absolute; right: 20u; bottom: 18u; padding: 8u 20u 6u; font: 700 62u/1 'FOC Cond', sans-serif; letter-spacing: .04em; text-transform: uppercase; color: var(--good); border: 7u solid var(--good); background: rgba(8,10,11,.8); transform: rotate(-7deg) scale(1.7); opacity: 0; transition: transform .22s var(--ease), opacity .12s; }
.foc-two .seat.is-ready .stamp { transform: rotate(-7deg); opacity: 1; }
.foc-two .road { position: absolute; right: 0; top: 400u; bottom: 0; width: 900u; overflow: hidden; pointer-events: auto; background: #0a0d0e; }
.foc-two .road.dim { opacity: .45; }
.foc-two .road .name { position: absolute; left: 0; right: 0; bottom: 0; padding: 90u 28u 22u; background: linear-gradient(0deg, rgba(5,7,8,.86), rgba(5,7,8,0)); font: 600 72u/1 'FOC Cond', sans-serif; text-transform: uppercase; }
.foc-two .road .name small { display: block; font: 500 28u/1 'FOC Cond', sans-serif; letter-spacing: .16em; margin-bottom: 10u; color: var(--sig); }
.foc-two .road .foc-direction { top: 16u; left: 50%; transform: translateX(-50%); }
.foc-two .road > button:not(.foc-direction) { position: absolute; top: 0; bottom: 0; width: 130u; display: flex; align-items: center; justify-content: center; }
.foc-two .road > button:first-of-type { left: 0; } .foc-two .road > button:nth-of-type(2) { right: 0; }
.foc-two .road > button:not(.foc-direction) .foc-ico { width: 78u; height: 78u; filter: drop-shadow(0 0 8u #000); opacity: .8; }
.foc-two .road.is-focus { outline: 7u solid var(--sig); outline-offset: -7u; }
.foc-two .call { position: absolute; right: 0; top: 400u; bottom: 0; width: 900u; background: rgba(8,10,11,.88); display: flex; flex-direction: column; justify-content: center; padding: 0 44u; }
.foc-two .call p { font: 500 48u/1.15 'FOC Cond', sans-serif; }
.foc-two .call b { display: block; font: 700 112u/1.1 'FOC Cond', sans-serif; color: var(--sig); margin: 22u 0; user-select: text; -webkit-user-select: text; pointer-events: auto; white-space: nowrap; }
.foc-two .call b.more { font-size: 60u; margin: 0; }
.foc.compact .foc-two .head { top: 50u; } .foc.compact .foc-two .head .foc-h1 { font-size: 92u; } .foc.compact .foc-two .head p { font-size: 34u; margin-top: 8u; }
.foc.compact .foc-two .body { bottom: 40u; width: 460u; }
.foc.compact .foc-two .foc-list { --row: 72u; --mark: 46u; --name: 56u; }
.foc.compact .foc-two .seats { top: 40u; width: 680u; gap: 18u; }
.foc.compact .foc-two .seat { height: 190u; padding: 16u 20u; } .foc.compact .foc-two .seat .who { font-size: 27u; } .foc.compact .foc-two .seat .car { font-size: 50u; margin-top: 8u; }
.foc.compact .foc-two .seat .wins { font-size: 72u; top: 12u; right: 18u; } .foc.compact .foc-two .seat .time { font-size: 44u; left: 20u; bottom: 16u; } .foc.compact .foc-two .stamp { font-size: 44u; border-width: 5u; right: 14u; bottom: 12u; }
.foc.compact .foc-two .seat.empty .car { font-size: 40u; }
.foc.compact .foc-two .road, .foc.compact .foc-two .call { top: 248u; width: 680u; }
.foc.compact .foc-two .road .name { font-size: 52u; padding: 50u 20u 14u; } .foc.compact .foc-two .road .name small { font-size: 22u; margin-bottom: 4u; }
.foc.compact .foc-two .call { padding: 0 26u; } .foc.compact .foc-two .call p { font-size: 34u; } .foc.compact .foc-two .call b { font-size: 78u; margin: 10u 0; } .foc.compact .foc-two .call b.more { font-size: 42u; }
`;

class SeatCard {
  readonly el: HTMLElement;
  private car = h('div', 'car'); private shell = h('div', 'shell');
  private time = h('div', 'time');
  private wins = h('div', 'wins');
  constructor(private who: string) { this.el = h('div', 'seat', h('div', 'who', who), this.car, this.shell, this.time, this.wins, h('div', 'stamp', 'Ready!')); }
  show(s: TwoSide | null, time: number | null, score: boolean): void {
    toggle(this.el, 'empty', !s); toggle(this.el, 'is-ready', !!s?.ready);
    setText(this.car, !s ? this.who === 'You' ? '' : 'Nobody yet' : s.here ? CAR_SPEC[s.car].name : 'Line broken');
    const body = s?.here && s.car !== 'moonster' ? bodyFor(s.car, s.body) : undefined;
    toggle(this.el, 'truck', !!body); setText(this.shell, body?.name ?? '');
    toggle(this.car, 'gold', !!s && s.here && CAR_SPEC[s.car].paint !== 'colours');
    setText(this.time, s && !s.ready && time !== null ? stageTime(time) : ''); setText(this.wins, s && score ? String(s.wins) : '');
  }
}

export class TwoScreen implements Screen {
  private door: HTMLElement;
  readonly el: HTMLElement;
  private readonly host;
  private list: BigList;
  private rows: HTMLElement[];
  private prompts: Prompts;
  private purse: PurseTag;
  private earned: Payout;
  private head = h('div', 'head rise');
  private title = h('h1', 'foc-h1 foc-shadow');
  private under = h('p', 'foc-shadow');
  private me = new SeatCard('You');
  private other = new SeatCard('Player 2');
  private shots = new Shots();
  private road: HTMLElement;
  private roadName = document.createTextNode('');
  private roadPlace = h('small');
  private call = h('div', 'call rise');
  /** what the page showed before, to notice what is new */
  private was: TwoView | null = null;
  /** the stage as we have just chosen it: the answer of the table takes a moment, and a quick thumb does not wait */
  private asked = 0; private answer = 0;
  private stageAt = 0;
  private home: StageSpec | null = null;
  private way: Way;
  private get chosen() { return this.home ?? this.ctx.host.stages[this.stageAt]!; }

  constructor(private ctx: Ctx) {
    this.host = ctx.host.two!; this.door = shedDoor(ctx);
    this.list = new BigList(ctx, [
      { name: 'Ready', blurb: '', act: () => this.ready() },
      { name: 'Stage', blurb: '', act: () => this.turn(1) },
      { name: 'Car', blurb: '', act: () => this.toGarage() },
      { name: 'Back', blurb: '', act: () => this.back() },
    ]);
    this.rows = [...this.list.el.querySelectorAll<HTMLElement>('.foc-item')];
    const arrow = (dir: -1 | 1) => { const b = h('button', '', icon(dir < 0 ? 'left' : 'right')); b.type = 'button'; b.addEventListener('click', () => { this.list.focus(1, false); this.turn(dir); }); return b; };
    this.way = new Way(ctx, s => {
      if (!this.lobby()) return;
      if (s && this.host.view().old) { this.ctx.toast('Update the game on the other computer first'); return; }
      this.home = s; this.pick();
    });
    this.road = h('div', 'road rise', ...this.shots.els, h('div', 'name', this.roadPlace, this.roadName), arrow(-1), arrow(1), this.way.el);
    this.prompts = new Prompts(ctx); this.purse = new PurseTag(ctx); this.earned = new Payout(ctx, this.purse);
    add(this.head, [this.title, this.under]);
    this.el = h('div', 'foc-screen foc-two', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead('Race / Two players', this.purse.el), this.door, this.head, this.earned.el, h('div', 'body', this.list.el), h('div', 'seats rise', this.me.el, this.other.el), this.road, this.call, this.prompts.el));
    this.refresh();
  }
  refresh(): void { showDoor(this.ctx, this.door); this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'left', label: 'Stage' }, { nav: 'back', label: 'Back' }]); }
  enter(): void { this.host.join(); this.purse.update(); this.list.focus(0, false); this.update(true); if (this.brought) { this.earned.pay(this.brought); this.brought = null; } }
  leave(): void { this.earned.clear(); clearTimeout(this.answer); }
  /** what the race has brought us, to be counted out when the page comes up */ brought: Reward | null = null;

  /** draws what the table says; `seen` = this page is on the screen */
  update(seen: boolean): void {
    const v = this.host.view(), { me, other, won } = v, was = this.was; this.was = v;
    if (seen && was?.me && other && (!was.other || other.ready && !was.other.ready)) this.ctx.host.sound('count'); // somebody came, or is ready
    const driven = v.phase !== 'lobby' || !!me && !!other && me.wins + other.wins > 0 || won !== null || me?.time != null, home = driven && me?.time != null;
    const mine = driven ? me?.time ?? null : null, theirs = driven && other && !other.out ? other.time : null;
    let title = 'Two players', under = '';
    if (v.line === 'full') { title = 'Full'; under = 'Two players are here already.'; }
    else if (!me || v.line !== 'on') { title = driven && home ? 'You are home!' : 'One moment'; under = 'Looking for the other computer \u2026'; }
    else if (v.phase === 'race' && home) { title = 'You are home!'; under = other && !other.out ? 'Player 2 is still driving.' : ''; }
    else if (v.phase === 'race') under = 'Player 2 is still driving.';
    else if (mine !== null && theirs !== null) { title = won === 'me' ? 'You win!' : won === 'other' ? 'Player 2 wins!' : 'Both win!'; under = won ? `By ${Math.max(0.1, Math.abs(mine - theirs)).toFixed(1)} seconds` : 'Exactly the same time!'; }
    else if (home) { title = 'You are home!'; under = !other || other.out ? 'Player 2 stopped.' : ''; }
    else if (won === 'other') title = 'Player 2 wins!';
    else if (other) under = me.ready ? other.ready ? '' : 'Waiting for player 2 \u2026' : other.ready ? 'Player 2 is ready!' : '';
    if (v.stage?.back && v.old) under = 'Update the game on the other computer first';
    setText(this.title, title); setText(this.under, under); toggle(this.head, 'won', won === 'me' && mine !== null);

    const flower = this.head.querySelector('.foc-rose-line'), rose = home && this.ctx.host.shed?.rose;
    if (rose && !flower) this.head.appendChild(roseLine(rose));
    if (!rose) flower?.remove();

    const score = !!me && !!other && me.wins + other.wins > 0;
    this.me.show(me, mine, score); this.other.show(other, theirs, score);
    const lobby = v.line === 'on' && v.phase === 'lobby';
    setText(this.rows[0].querySelector('.name')!, me?.ready ? 'Wait' : home || won ? 'Again' : 'Ready');
    toggle(this.rows[0], 'off', !lobby || !other); toggle(this.rows[1], 'off', !lobby); toggle(this.road, 'dim', !lobby);

    // nobody else yet: what to type over there, instead of the stage
    const alone = v.line === 'on' && !other; toggle(this.call, 'off', !alone); this.call.style.display = alone ? '' : 'none'; this.road.style.display = alone ? 'none' : '';
    if (alone && !this.call.firstChild) {
      const [first, ...more] = v.addresses.map(a => a.replace(/^http:\/\//, ''));
      add(this.call, [h('p', '', 'On the other computer, open'), h('b', '', first ?? location.host), ...more.map(a => h('b', 'more', 'or ' + a)), h('p', '', 'and choose \u201cTwo players\u201d.')]);
    }
    if (v.stage && performance.now() > this.asked + 600) { const i = this.ctx.host.stages.findIndex(s => s.id === v.stage!.id.replace(/-back$/, '')); if (i >= 0) { this.stageAt = i; this.home = v.stage.back ? v.stage : null; } }
    this.showStage();
  }
  private showStage(): void { const s = this.chosen; this.way.show(s); this.ctx.consider(s); this.shots.show(s.id); this.roadName.data = s.name; setText(this.roadPlace, PLACE_NAME[s.place] + (this.was?.real ? '  \u00b7  Real cars' : '')); }

  private lobby(): boolean { const v = this.host.view(); if (v.line !== 'on') return false; if (v.phase === 'lobby') return true; this.ctx.toast('Player 2 is still driving'); return false; }
  private ready(): void { const v = this.host.view(); if (!v.other) { this.ctx.toast('First the other computer has to come'); return; } if (!this.lobby()) return; if (this.home && v.old) { this.ctx.toast('Update the game on the other computer first'); return; } if (!v.me?.ready) this.ctx.suit(this.chosen); this.host.ready(!v.me?.ready); }
  private turn(dir: -1 | 1): void {
    if (!this.lobby()) return; const all = this.ctx.host.stages;
    this.stageAt = (this.stageAt + dir + all.length) % all.length; this.home = null; this.pick();
  }
  private pick(): void {
    this.asked = performance.now(); this.host.pick(this.chosen); this.showStage();
    clearTimeout(this.answer); this.answer = window.setTimeout(() => this.update(true), 620); // the other one may have chosen in the same moment, and the table took theirs
  }
  private toGarage(): void { this.host.ready(false); this.host.rest(); this.ctx.open('garage', true); }
  private back(): void { this.host.rest(); this.host.leave(); this.was = null; this.ctx.open('race'); }
  nav(input: NavInput): void {
    if (input === 'way') { this.way.turn(); return; }
    if (input === 'tabL' && this.ctx.host.shed) { this.host.ready(false); this.host.rest(); this.ctx.open('shed', true); return; }
    if (input === 'left' || input === 'right') { this.ctx.host.sound('move'); this.list.focus(1, false); this.turn(input === 'left' ? -1 : 1); }
    else if (!this.list.nav(input) && input === 'back') { this.ctx.host.sound('back'); this.back(); }
  }
}
