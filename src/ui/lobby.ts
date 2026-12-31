/** Where those meet who race together at home: before a race and after it. One of them is just learning to read. */

import { bodyFor } from '../gfx/monsters/rack.ts';
import { CAR_SPEC, type StageSpec } from '../contracts.ts';
import { buildName, readBuild } from '../shared/build.ts';
import type { Reward } from '../shared/prizes.ts';
import type { NavInput, PartySide, PartyView } from './types.ts';
import { BigList, Prompts, pageHead, type BigItem, type Ctx, type Screen } from './core.ts';
import { shedDoor, showDoor } from './shed.ts';
import { roseLine } from './roses.ts';
import { css } from './css.ts';
import { Payout, PurseTag } from './cups.ts';
import { add, clear, h, setText, toggle } from './dom.ts';
import { PLACE_NAME, stageTime } from './format.ts';
import { icon } from './glyphs.ts';
import { Shots, Way, shotOf } from './stages.ts';

export const LOBBY_CSS = css`
.foc-lobby .body { position: absolute; left: 0; bottom: 96u; width: 620u; }
.foc-lobby .foc-blurb { display: none; }
.foc-lobby .head { position: absolute; left: 0; top: 104u; }
.foc-lobby .head .foc-h1 { font-size: 140u; }
.foc-lobby .head.won .foc-h1 { color: var(--sig); }
.foc-lobby .head.long .foc-h1 { font-size: 84u; }
.foc-lobby .head p { margin-top: 16u; max-width: 700u; font: 500 44u/1.1 'FOC Cond', sans-serif; letter-spacing: .02em; }
.foc-lobby .foc-item.off { opacity: .35; }
.foc-lobby .foc-earned { position: absolute; left: 0; top: 346u; flex-direction: row; align-items: center; --coin: 56u; --cup: 78u; --word: 44u; } .foc-lobby .foc-earned .cup { gap: 14u; white-space: nowrap; } .foc-lobby .foc-earned .pay { gap: 6u; }
.foc-lobby .foc-earned.pair { gap: 16u; --coin: 44u; --cup: 58u; --word: 36u; } .foc-lobby .foc-earned.pair .cup span { display: none; }
.foc.compact .foc-lobby .foc-earned { top: 190u; --coin: 38u; --cup: 46u; --word: 28u; } .foc.compact .foc-lobby .foc-earned .pay { gap: 4u; } .foc.compact .foc-lobby .foc-earned.pair { gap: 10u; --coin: 27u; --cup: 34u; --word: 21u; }
.foc-lobby .seats { position: absolute; right: 0; top: 104u; width: 900u; display: grid; grid-template-columns: 1fr 1fr; gap: 28u; }
.foc-lobby .seat { position: relative; height: 268u; padding: 24u 28u; background: rgba(8,10,11,.74); border-bottom: 7u solid var(--faint); }
.foc-lobby .seat.is-ready { border-bottom-color: var(--good); }
.foc-lobby .seat .who { font: 600 34u/1 'FOC Cond', sans-serif; letter-spacing: .14em; text-transform: uppercase; color: var(--sig); }
.foc-lobby .seat .car { font: 600 76u/1 'FOC Cond', sans-serif; text-transform: uppercase; margin-top: 14u; white-space: nowrap; }
.foc-lobby .seat.truck .car { font-size: 53u; margin-top: 8u; }
.foc-lobby .seat .shell { font: 600 32u/1 'FOC Cond', sans-serif; margin-top: 3u; white-space: nowrap; }
.foc.compact .foc-lobby .seat.truck .car { font-size: 37u; margin-top: 5u; }
.foc.compact .foc-lobby .seat .shell { font-size: 24u; }
.foc-lobby .seat .car.gold { background: linear-gradient(100deg, #b97a1b, #f3c64f 34%, #fff8d2 52%, #e2a53a 78%); -webkit-background-clip: text; background-clip: text; color: transparent; }
.foc-lobby .seat .time { position: absolute; left: 28u; bottom: 22u; font: 600 60u/1 'FOC Cond', sans-serif; }
.foc-lobby .seat .wins { position: absolute; right: 26u; top: 16u; font: 700 104u/1 'FOC Cond', sans-serif; }
.foc-lobby .seat.empty { border: 3u dashed var(--faint); background: rgba(8,10,11,.5); }
.foc-lobby .seat.empty .car { color: var(--dim); font-size: 54u; }
.foc-lobby .stamp { position: absolute; right: 20u; bottom: 18u; padding: 8u 20u 6u; font: 700 62u/1 'FOC Cond', sans-serif; letter-spacing: .04em; text-transform: uppercase; color: var(--good); border: 7u solid var(--good); background: rgba(8,10,11,.8); transform: rotate(-7deg) scale(1.7); opacity: 0; transition: transform .22s var(--ease), opacity .12s; }
.foc-lobby .seat.is-ready .stamp { transform: rotate(-7deg); opacity: 1; }
.foc-lobby .road { position: absolute; right: 0; top: 400u; bottom: 0; width: 900u; overflow: hidden; pointer-events: auto; background: #0a0d0e; }
.foc-lobby .road.dim { opacity: .45; }
.foc-lobby .road .name { position: absolute; left: 0; right: 0; bottom: 0; padding: 90u 28u 22u; background: linear-gradient(0deg, rgba(5,7,8,.86), rgba(5,7,8,0)); font: 600 72u/1 'FOC Cond', sans-serif; text-transform: uppercase; }
.foc-lobby .road .name small { display: block; font: 500 28u/1 'FOC Cond', sans-serif; letter-spacing: .16em; margin-bottom: 10u; color: var(--sig); }
.foc-lobby .road .foc-direction { top: 16u; left: 50%; transform: translateX(-50%); }
.foc-lobby .road > button:not(.foc-direction) { position: absolute; top: 0; bottom: 0; width: 130u; display: flex; align-items: center; justify-content: center; }
.foc-lobby .road > button:first-of-type { left: 0; } .foc-lobby .road > button:nth-of-type(2) { right: 0; }
.foc-lobby .road > button:not(.foc-direction) .foc-ico { width: 78u; height: 78u; filter: drop-shadow(0 0 8u #000); opacity: .8; }
.foc-lobby .road.is-focus { outline: 7u solid var(--sig); outline-offset: -7u; }
.foc-lobby .call { position: absolute; right: 0; top: 400u; bottom: 0; width: 900u; background: rgba(8,10,11,.88); display: flex; flex-direction: column; justify-content: center; padding: 0 44u; }
.foc-lobby .call p { font: 500 48u/1.15 'FOC Cond', sans-serif; }
.foc-lobby .call b { display: block; font: 700 64u/1.1 'FOC Cond', sans-serif; color: var(--sig); margin: 6u 0 34u; white-space: nowrap; }
.foc.compact .foc-lobby .head { top: 50u; } .foc.compact .foc-lobby .head .foc-h1 { font-size: 92u; } .foc.compact .foc-lobby .head.long .foc-h1 { font-size: 54u; } .foc.compact .foc-lobby .head p { font-size: 34u; margin-top: 8u; max-width: 440u; }
.foc.compact .foc-lobby .body { bottom: 54u; width: 460u; }
.foc.compact .foc-lobby .foc-list { --row: 72u; --mark: 46u; --name: 56u; } .foc.compact .foc-lobby .foc-list.five { --row: 52u; --mark: 34u; --name: 43u; }
.foc.compact .foc-lobby .seats { top: 40u; width: 680u; gap: 18u; }
.foc.compact .foc-lobby .seat { height: 190u; padding: 16u 20u; } .foc.compact .foc-lobby .seat .who { font-size: 27u; } .foc.compact .foc-lobby .seat .car { font-size: 50u; margin-top: 8u; }
.foc.compact .foc-lobby .seat .wins { font-size: 72u; top: 12u; right: 18u; } .foc.compact .foc-lobby .seat .time { font-size: 44u; left: 20u; bottom: 16u; } .foc.compact .foc-lobby .stamp { font-size: 44u; border-width: 5u; right: 14u; bottom: 12u; }
.foc.compact .foc-lobby .seat.empty .car { font-size: 40u; }
.foc.compact .foc-lobby .road, .foc.compact .foc-lobby .call { top: 248u; width: 680u; }
.foc.compact .foc-lobby .road .name { font-size: 52u; padding: 50u 20u 14u; } .foc.compact .foc-lobby .road .name small { font-size: 22u; margin-bottom: 4u; }
.foc.compact .foc-lobby .call { padding: 0 26u; } .foc.compact .foc-lobby .call p { font-size: 34u; } .foc.compact .foc-lobby .call b { font-size: 46u; margin: 2u 0 16u; }
`;

class SeatCard {
  readonly el: HTMLElement;
  private who = h('div', 'who');
  private car = h('div', 'car'); private shell = h('div', 'shell');
  private time = h('div', 'time');
  private wins = h('div', 'wins');
  constructor() { this.el = h('div', 'seat', this.who, this.car, this.shell, this.time, this.wins, h('div', 'stamp', 'Ready!')); }
  show(s: PartySide | null, time: number | null, score: boolean): void {
    toggle(this.el, 'empty', !s); toggle(this.el, 'is-ready', !!s?.ready);
    setText(this.who, s ? s.me ? 'You' : s.name : ''); setText(this.car, !s ? 'Nobody yet' : s.here ? CAR_SPEC[s.car].name : 'Line broken');
    const body = s?.here && s.car !== 'moonster' ? bodyFor(s.car, s.body) : undefined;
    toggle(this.el, 'truck', !!body); setText(this.shell, body?.name ?? '');
    toggle(this.car, 'gold', !!s && s.here && CAR_SPEC[s.car].paint !== 'colours');
    setText(this.time, s && !s.ready && time !== null ? stageTime(time) : ''); setText(this.wins, s && score ? String(s.wins) : '');
  }
}

/** which copy has to be updated; nobody can tell two of the same day apart */
export function older(theirs: string, ours: string): string {
  const [a, b] = [theirs, ours].map(x => readBuild(x)?.date ?? ''); return !a || !b || a === b ? 'Update both games, then try again.' : a < b ? 'Theirs is older. It needs the update.' : 'Yours is older. Update it, then try again.';
}

type Role = 'host' | 'guest' | 'out';
export class LobbyScreen implements Screen {
  private door: HTMLElement;
  readonly el: HTMLElement;
  private readonly host;
  private role: Role | null = null;
  private list!: BigList;
  private rows!: HTMLElement[];
  private body = h('div', 'body');
  private prompts: Prompts;
  private purse: PurseTag;
  private earned: Payout;
  private head = h('div', 'head rise');
  private title = h('h1', 'foc-h1 foc-shadow');
  private under = h('p', 'foc-shadow');
  private cards: SeatCard[] = [];
  private seats = h('div', 'seats rise');
  private shots = new Shots();
  private road: HTMLElement;
  private arrows: HTMLElement[];
  private roadName = document.createTextNode('');
  private roadPlace = h('small');
  private call = h('div', 'call rise');
  /** what the page showed before, to notice what is new */
  private was: PartyView | null = null;
  private stageAt = 0;
  /** the other way, or a random road: what the list of stages does not have */
  private other: StageSpec | null = null;
  /** the road we have found a car for */ private fitted = '';
  private way: Way;
  private get chosen() { return this.other ?? this.ctx.host.stages[this.stageAt]!; }

  constructor(private ctx: Ctx) {
    this.host = ctx.host.party!; this.door = shedDoor(ctx);
    this.arrows = ([-1, 1] as const).map(dir => { const b = h('button', '', icon(dir < 0 ? 'left' : 'right')); b.type = 'button'; b.addEventListener('click', () => { this.list.focus(1, false); this.turn(dir); }); return b; });
    this.way = new Way(ctx, s => { if (this.lobby()) { this.other = s; this.pick(); } });
    this.road = h('div', 'road rise', ...this.shots.els, h('div', 'name', this.roadPlace, this.roadName), ...this.arrows, this.way.el);
    this.prompts = new Prompts(ctx); this.purse = new PurseTag(ctx); this.earned = new Payout(ctx, this.purse);
    add(this.head, [this.title, this.under]);
    this.el = h('div', 'foc-screen foc-lobby', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead('Race / Play together', this.purse.el), this.door, this.head, this.earned.el, this.body, this.seats, this.road, this.call, this.prompts.el));
    this.be('guest');
  }
  /** the host chooses the road, a guest sees it, and whoever does not sit at the table can only leave */
  private be(role: Role): void {
    if (role === this.role) return; const at = this.role && this.list.index; this.role = role;
    const ready = { name: 'Ready', blurb: '', act: () => this.ready() }, car = { name: 'Car', blurb: '', act: () => this.toGarage() }, leave = { name: 'Leave', blurb: '', act: () => this.back() };
    const items: BigItem[] = role === 'out' ? [leave] : role === 'guest' ? [ready, car, leave] : [ready, { name: 'Road', blurb: '', act: () => this.turn(1) }, { name: 'Random road', blurb: '', act: () => { if (this.lobby()) { this.host.ready(false); this.ctx.open('random', true); } } }, car, leave];
    this.list = new BigList(this.ctx, items); toggle(this.list.el, 'five', role === 'host'); clear(this.body); this.body.appendChild(this.list.el); this.rows = [...this.list.el.querySelectorAll<HTMLElement>('.foc-item')]; if (at && role !== 'out') this.list.focus(Math.min(at, items.length - 1), false);
    for (const e of [...this.arrows, this.way.el]) e.style.display = role === 'host' ? '' : 'none'; this.refresh();
  }
  refresh(): void { showDoor(this.ctx, this.door, this.role !== 'out'); this.prompts.set([{ nav: 'ok', label: 'Choose' }, ...(this.role === 'host' ? [{ nav: 'left' as const, label: 'Road' }] : []), { nav: 'back', label: 'Leave' }]); }
  enter(): void { this.purse.update(); this.update(true); this.list.focus(0, false); if (this.brought) { this.earned.pay(this.brought); this.brought = null; } }
  leave(): void { this.earned.clear(); this.fitted = ''; }
  /** what the race has brought us, to be counted out when the page comes up */ brought: Reward | null = null;

  /** draws what the table says; `seen` = this page is on the screen */
  update(seen: boolean): void {
    const v = this.host.view(), { me, others, won, line } = v, was = this.was, lobby = line === 'on' && v.phase === 'lobby', sits = line !== 'build' && line !== 'left' && line !== 'silent' && line !== 'full'; this.was = v;
    this.be(!sits ? 'out' : v.hosting ? 'host' : 'guest');
    // a car that may go there, before anybody sees another one
    if (seen && lobby && v.road && this.fitted !== v.road.id) { this.fitted = v.road.id; this.ctx.seat(v.road); }
    if (seen && was?.me && (others.length > was.others.length || others.some((o, i) => o.ready && !was.others[i]?.ready))) this.ctx.host.sound('count'); // somebody came, or is ready
    const all = [...me ? [me] : [], ...others], driven = v.phase !== 'lobby' || all.some(s => s.wins) || me?.time != null, home = driven && me?.time != null, on = others.filter(o => !o.out && o.time === null);
    const time = (s: PartySide): number | null => driven && !s.out ? s.time : null, mine = me && time(me), rest = others.map(time).filter(t => t !== null), best = Math.min(...rest), waits = others.filter(o => !o.ready);
    const still = on.length === 1 ? `${on[0]!.name} is still driving.` : `${on.length} are still driving.`;
    const asks = !others.length ? 'Waiting for a friend. On the other computer, choose Play together.' : !me ? '' : me.ready ? waits.length === 1 ? `Waiting for ${waits[0]!.name} …` : waits.length ? 'Waiting for the others …' : '' : others.length === 1 && others[0]!.ready ? `${others[0]!.name} is ready!` : '';
    let title = 'Play together', under = '';
    if (line === 'build') title = 'You can’t join yet';
    else if (line === 'full') { title = 'Full'; under = 'Both places are taken.'; }
    else if (line === 'left') { title = home ? 'You are home!' : 'Oh!'; under = 'The host has left.'; }
    else if (line === 'silent') { title = 'Can’t connect'; under = 'Their game doesn’t answer. Ask a grown-up to check the firewall.'; }
    else if (!me || line !== 'on') { title = home ? 'You are home!' : 'One moment'; under = 'Looking for the other computer …'; }
    else if (v.phase !== 'lobby' && home) { title = 'You are home!'; under = on.length ? still : ''; }
    else if (v.phase !== 'lobby') under = me.out ? 'They’re still driving. You’re in the next one.' : still;
    else if (mine !== null && rest.length) { title = won?.me ? 'You win!' : won ? `${won.name} wins!` : others.length > 1 ? 'A tie!' : 'Both win!'; under = !won ? 'Exactly the same time!' : `By ${Math.max(0.1, Math.abs(mine - best)).toFixed(1)} seconds`; }
    else if (home) { title = 'You are home!'; under = others.length === 1 && others[0]!.stopped && !me.ready && !others[0]!.ready ? `${others[0]!.name} stopped.` : asks; }
    else if (won && !won.me) title = `${won.name} wins!`;
    else under = asks;
    setText(this.title, title); setText(this.under, under); toggle(this.head, 'won', !!won?.me && mine !== null); toggle(this.head, 'long', title.length > 14);

    const flower = this.head.querySelector('.foc-rose-line'), rose = home && this.ctx.host.shed?.rose;
    if (rose && !flower) this.head.appendChild(roseLine(rose));
    if (!rose) flower?.remove();

    while (this.cards.length < v.seats) this.seats.appendChild(this.cards[this.cards.push(new SeatCard()) - 1]!.el);
    this.cards.forEach((c, i) => { const s = all[i] ?? null; c.show(s, s && time(s), all.some(x => x.wins)); }); this.seats.style.display = me ? '' : 'none';
    setText(this.rows[0]!.querySelector('.name')!, this.role === 'out' ? 'Leave' : me?.ready ? 'Wait' : home || won ? 'Again' : 'Ready');
    if (this.role !== 'out') toggle(this.rows[0]!, 'off', !lobby || !others.length); if (this.role === 'host') for (const i of [1, 2]) toggle(this.rows[i]!, 'off', !lobby); toggle(this.road, 'dim', !lobby);

    const apart = line === 'build'; this.call.style.display = apart ? '' : 'none'; this.road.style.display = !apart && v.road ? '' : 'none';
    if (apart && v.theirBuild !== was?.theirBuild) { clear(this.call); add(this.call, [h('p', '', 'Their game'), h('b', '', buildName(readBuild(v.theirBuild))), h('p', '', 'Your game'), h('b', '', buildName(readBuild(v.build))), h('p', '', older(v.theirBuild, v.build))]); }
    if (v.road) { const i = this.ctx.host.stages.findIndex(s => s.id === v.road!.id); if (i >= 0) this.stageAt = i; else if (v.road.back) this.stageAt = this.ctx.host.stages.findIndex(s => s.id === v.road!.id.replace(/-back$/, '')); this.other = i >= 0 ? null : v.road; this.showStage(); }
  }
  private showStage(): void {
    const s = this.chosen, random = s.id.startsWith('random-'); this.way.show(s); if (this.role === 'host') this.way.el.style.display = random ? 'none' : '';
    this.ctx.consider(s); this.shots.show(shotOf(this.ctx.host.stages, s)); this.roadName.data = s.name; setText(this.roadPlace, [random && 'Random road', PLACE_NAME[s.place], s.back && 'The other way', this.was?.real && 'Real cars'].filter(Boolean).join('  ·  '));
  }

  private lobby(): boolean { const v = this.host.view(); if (v.line !== 'on') return false; if (v.phase === 'lobby') return true; this.ctx.toast('They’re still driving'); return false; }
  private ready(): void { const { me, others } = this.host.view(); if (!others.length) { this.ctx.toast('First a friend has to come'); return; } if (!this.lobby()) return; if (!me?.ready) this.ctx.suit(this.chosen); this.host.ready(!me?.ready); }
  private turn(dir: -1 | 1): void {
    if (this.role !== 'host' || !this.lobby()) return; const all = this.ctx.host.stages;
    this.stageAt = (this.stageAt + dir + all.length) % all.length; this.other = null; this.pick();
  }
  private pick(): void { this.host.pick(this.chosen); this.showStage(); }
  private toGarage(): void { this.host.ready(false); this.host.rest(); this.ctx.open('garage', true); }
  private back(): void { this.host.rest(); this.host.leave(); this.was = null; this.ctx.open('together'); }
  nav(input: NavInput): void {
    if (input === 'way') { if (this.role === 'host' && !this.chosen.id.startsWith('random-')) this.way.turn(); return; }
    if (input === 'tabL' && this.ctx.host.shed && this.role !== 'out') { this.host.ready(false); this.host.rest(); this.ctx.open('shed', true); return; }
    if (input === 'left' || input === 'right') { if (this.role !== 'host') return; this.ctx.host.sound('move'); this.list.focus(1, false); this.turn(input === 'left' ? -1 : 1); }
    else if (!this.list.nav(input) && input === 'back') { this.ctx.host.sound('back'); this.back(); }
  }
}
