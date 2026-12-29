/** A hill and a bike. Neither choice changes the car parked in the hall. */
import { CAR_SPEC, type CarId, type HelpLevel } from '../contracts.ts';
import { NOSE } from '../shared/ascent.ts';
import type { Bike } from '../shared/bikes.ts';
import { HILLS, hillTarget, solo } from '../shared/climb.ts';
import { inGarage, inShed, MOTORBIKES } from '../shared/shed.ts';
import { ribbon, type Mark, type HillResult } from '../game/climb.ts';
import { helpStep, HELP_NAME, stageTime } from './format.ts';
import { ActionBar, pageHead, Prompts, type Ctx, type Screen } from './core.ts';
import { carPhoto } from './cups.ts';
import { css } from './css.ts';
import { clear, h, toggle } from './dom.ts';
import { icon, medalDisc } from './glyphs.ts';
import { ghostOn, Shots } from './stages.ts';
import type { NavInput } from './types.ts';

export const CLIMB_CSS = css`
.foc-hills .routes { position: absolute; left: 0; right: 0; top: 112u; bottom: 362u; display: flex; gap: 30u; }
.foc-hills .bank { position: relative; flex: 1; min-width: 0; background: #252a2c center / cover no-repeat; border-radius: 9u; text-align: left; opacity: .72; transition: opacity .2s, transform .22s var(--ease); }
.foc-hills .bank:before, .foc-hills .bank:after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
.foc-hills .bank:before { background: linear-gradient(180deg, transparent 42%, rgba(3,5,7,.88)); }
.foc-hills .bank:after { border: max(1px, 2u) solid rgba(243,240,232,.23); }
.foc-hills .bank.is-focus { opacity: 1; transform: scale(1.024); }
.foc-hills .bank.is-focus:after { border: max(3px, 6u) solid var(--sig); }
.foc-hills .name { position: absolute; left: 30u; bottom: 30u; }
.foc-hills b, .foc-hills .ride { display: block; font: 600 60u/1 'FOC Cond', sans-serif; text-transform: uppercase; }
.foc-hills .bank:last-child b { font-size: 48u; }
.foc.compact .foc-hills .bank:last-child b { font-size: 32u; }
.foc-hills .bike b.long { font-size: 36u; }
.foc.compact .foc-hills .bike b.long { font-size: 25u; }
.foc-hills .bank .foc-label { margin-bottom: 10u; }
.foc-hills .tall { position: absolute; top: 20u; left: 20u; padding: 8u 16u; background: #141618df; font: 600 38u/1 'FOC Cond', sans-serif; border-left: 5u solid var(--sig); }
.foc-hills .lapel { left: auto; right: 20u; display: flex; align-items: center; gap: 12u; border: none; }
.foc-hills .lapel svg { width: 40u; height: 40u; }
.foc-hills .lapel:empty { display: none; }
.foc-hills .start { position: absolute; bottom: 100u; left: 0; right: 0; height: 204u; display: flex; gap: 42u; align-items: center; }
.foc-hills .bike { display: flex; align-items: center; gap: 24u; background: #111519dc; border-radius: 8u; height: 100%; }
.foc-hills .bike b { font-size: 52u; margin-top: 10u; }
.foc-hills .bike .which { width: 310u; }
.foc-hills .photo { background: center / cover no-repeat; width: 266u; height: 162u; border-radius: 5u; }
.foc-hills .swap { height: 100%; width: 68u; color: var(--sig); }
.foc-hills .swap:hover { color: var(--ink); }
.foc-hills .swap .foc-ico { width: 42u; height: 42u; }
.foc-hills .words { flex: 1; font-size: 32u; line-height: 1.28; }
.foc-hills .words .foc-label { margin-bottom: 10u; color: var(--sig); }
.foc-hills .ride { display: flex; align-items: center; justify-content: center; padding: 0 40u; height: 126u; gap: 20u; background: var(--sig); color: #111416; border-radius: 8u; }
.foc-hills .ride:hover { background: var(--ink); }
.foc-hills .ride .foc-ico { width: 42u; height: 42u; }
.foc.compact .foc-hills .routes { top: 66u; bottom: 228u; gap: 17u; }
.foc.compact .foc-hills .name { left: 19u; bottom: 16u; }
.foc.compact .foc-hills b, .foc.compact .foc-hills .ride { font-size: 39u; }
.foc.compact .foc-hills .tall { left: 12u; top: 12u; padding: 5u 9u; font-size: 28u; }
.foc.compact .foc-hills .lapel { left: auto; right: 12u; }
.foc.compact .foc-hills .lapel svg { width: 30u; height: 30u; }
.foc.compact .foc-hills .start { bottom: 62u; height: 136u; gap: 25u; }
.foc.compact .foc-hills .bike { gap: 12u; }
.foc.compact .foc-hills .bike .which { width: 216u; }
.foc.compact .foc-hills .bike b { font-size: 36u; }
.foc.compact .foc-hills .photo { width: 164u; height: 100u; }
.foc.compact .foc-hills .swap { width: 50u; }
.foc.compact .foc-hills .ride { height: 88u; padding: 0 24u; gap: 10u; }
.foc.compact .foc-hills .words { font-size: 25u; }
.foc-hill-end .board { position: absolute; top: 0; left: 0; padding: 24u 36u 26u; border-left: 8u solid var(--sig); }
.foc-hill-end .foc-label { letter-spacing: .1em; }
.foc-hill-end .jumbo { display: flex; align-items: center; gap: 20u; margin: 4u 0 7u; font: 600 96u/1 'FOC Cond', sans-serif; }
.foc-hill-end .jumbo svg { width: 86u; height: 86u; }
.foc-hill-end .next { font: 500 30u/1.2 'FOC Text', sans-serif; }
.foc-hill-end .new { color: var(--sig); }
.foc-hill-end .round { position: absolute; top: 0; right: 0; padding: 24u 28u; }
.foc-hill-end .row { display: flex; gap: 18u; padding-top: 12u; }
.foc-hill-end .mark { min-width: 98u; color: #e2ded3; border-top: 4u solid #ffffff51; padding-top: 9u; font: 600 38u/1 'FOC Cond', sans-serif; text-align: center; }
.foc-hill-end .mark.high { color: var(--sig); border-color: var(--sig); }
.foc-hill-end .foc-actions { background: #070b0de0; padding: 10u 34u 8u; bottom: 10u; gap: 42u; border-radius: 6u; }
.foc-hill-end .foc-action { display: flex; align-items: center; gap: 12u; padding: 15u 0; font-size: 43u; opacity: .83; }
.foc-hill-end .foc-action svg { width: 41u; height: 41u; }
.foc-hill-end .foc-action.is-focus { color: var(--sig); opacity: 1; }
.foc.compact .foc-hill-end .board, .foc.compact .foc-hill-end .round { padding: 13u 19u; }
.foc.compact .foc-hill-end .jumbo { font-size: 65u; gap: 14u; }
.foc.compact .foc-hill-end .jumbo svg { width: 56u; height: 56u; }
.foc.compact .foc-hill-end .mark, .foc.compact .foc-hill-end .foc-action { font-size: 31u; }
.foc.compact .foc-hill-end .foc-actions { padding: 6u 24u; }
.foc.compact .foc-hill-end .foc-action svg { width: 29u; height: 29u; }
.foc.compact .foc-hill-end .next { font-size: 23u; }
`;

const hints: Record<HelpLevel, string> = {
  off: 'Ease off as the front wheel lifts. Too much and over you go.',
  light: 'A little help with wheelspin. Watch the front wheel.',
  medium: 'Some help with the throttle. You pick the line and steer.',
  strong: 'The rider leans forward and catches the throttle. You steer.',
  extra: 'The rider helps you steer. Pick a line and give it the beans.',
  full: 'Aim at the gate and hold Go. The rider helps you stay on course.',
  custom: 'Your own mix of help with wheelspin, slides and steering.',
};

export class HillsScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts;
  private index = 0;
  private bike: Bike = 'conker';
  private bikes: Bike[] = [];
  private chosen = false;
  private rideWord = h('span', '', 'Ride!');
  private pictures = new Map<CarId, HTMLElement>();
  private name = h('b', '');
  private kind = h('div', 'foc-label');
  private note = h('p', '');
  private how = h('div', 'foc-label');
  private photo = h('div', '');
  private banks = [...HILLS, { ...NOSE, going: 'Road · All machines' }].map(hill => {
    const tall = h('div', 'tall'), best = h('div', 'tall lapel'), el = h('button', 'bank', tall, best, h('div', 'name foc-shadow', h('div', 'foc-label', hill.going), h('b', '', hill.name)));
    el.type = 'button';
    Shots.url(hill.id).then(link => { el.style.backgroundImage = 'url(' + link + ')'; }, () => {});
    return { el, tall, best };
  });

  constructor(private ctx: Ctx) {
    this.prompts = new Prompts(ctx);
    this.banks.forEach(({ el }, i) => {
      el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.pick(i); });
      el.addEventListener('click', () => this.pick(i));
    });
    const swap = (d: -1 | 1) => {
      const b = h('button', 'swap', icon(d === 1 ? 'right' : 'left'));
      b.type = 'button'; b.setAttribute('aria-label', d === 1 ? 'Next bike' : 'Previous bike'); b.addEventListener('click', () => this.swap(d)); return b;
    };
    const ride = h('button', 'ride', this.rideWord, icon('play'));
    ride.type = 'button'; ride.addEventListener('click', () => this.go());
    this.el = h('div', 'foc-screen foc-page foc-hills', h('div', 'foc-shade full'), h('div', 'foc-safe',
      pageHead('Race / Hill climb'), h('div', 'routes rise', ...this.banks.map(b => b.el)),
      h('div', 'start rise', h('div', 'bike', swap(-1), this.photo, h('div', 'which', this.kind, this.name), swap(1)),
        h('div', 'words foc-shadow', this.how, this.note), ride), this.prompts.el));
  }

  enter() {
    const { car, units } = this.ctx.settings();
    this.bikes = MOTORBIKES.filter(solo).filter(id => this.ctx.host.purse.has(`car:${id}`));
    if (!this.bikes.some(b => !inShed(b))) this.bikes.unshift('conker');
    if (!this.chosen || !this.bikes.includes(this.bike)) this.bike = solo(car) && this.bikes.includes(car) ? car : this.bikes[0];
    this.banks.forEach(({ tall, best }, i) => {
      if (i === HILLS.length) {
        const record = this.ctx.host.record(NOSE.id);
        tall.textContent = '+' + altitude(706, units); clear(best);
        if (record?.medal) best.append(medalDisc(record.medal));
        if (record && Number.isFinite(record.best)) best.append(h('span', '', stageTime(record.best)));
        return;
      }
      const hill = HILLS[i], mark = this.ctx.host.hillBook?.best(hill);
      tall.textContent = hillTarget(hill.rise, units === 'mph'); clear(best);
      if (mark) best.append(medalDisc(ribbon(hill, mark), undefined, 'bike'), h('span', '', score(mark, units)));
    });
    this.pick(this.index);
  }
  private get road() { return this.index === HILLS.length; }
  private get help() { return this.ctx.host.hillBook?.help ?? this.ctx.settings().help; }
  private aid(d: -1 | 1) {
    if (this.road) return;
    const book = this.ctx.host.hillBook;
    if (!book) return;
    book.help = helpStep(this.help, d);
    this.ctx.host.sound('move');
    this.how.textContent = 'Hill help · ' + HELP_NAME[book.help]; this.note.textContent = hints[book.help];
    this.refresh();
  }
  refresh() {
    if (this.road) { this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'left', label: 'Hill', only: 'keys' }, { nav: 'back', label: 'Race' }]); return; }
    this.prompts.set([{ nav: 'ok', label: 'Ride!' }, { nav: 'left', label: 'Hill', only: 'keys' }, { nav: 'up', label: 'Help · ' + HELP_NAME[this.help] }, ...(this.bikes.length > 1 ? [{ nav: 'tabL' as const, pair: 'tabR' as const, label: 'Bike', only: 'keys' as const }] : []), { nav: 'back', label: 'Race' }]);
  }
  private pick(i: number) {
    i = (i + this.banks.length) % this.banks.length;
    if (this.index !== i) this.ctx.host.sound('move');
    this.index = i;
    this.rideWord.textContent = this.road ? 'Choose' : 'Ride!';
    this.el.querySelectorAll<HTMLElement>('.swap').forEach(b => b.style.visibility = !this.road && this.bikes.length > 1 ? '' : 'hidden');
    this.how.textContent = this.road ? 'How quick can you get there?' : 'How high can you get?';
    this.note.textContent = this.road ? 'From the lake to the stars. Pick a machine and race the clock. One set of tyres all the way.' : HILLS[i].hint;
    this.showBike(); this.refresh();
    this.banks.forEach(({ el }, j) => toggle(el, 'is-focus', i === j));
  }
  private swap(d: number) {
    if (this.road || this.bikes.length < 2) return;
    this.chosen = true;
    this.bike = this.bikes[(this.bikes.indexOf(this.bike) + d + this.bikes.length) % this.bikes.length];
    this.ctx.host.sound('move'); this.showBike();
  }
  private showBike() {
    const id = this.road ? this.ctx.settings().car : this.bike;
    let photo = this.pictures.get(id);
    if (!photo) { this.pictures.set(id, photo = h('div', 'photo')); carPhoto(id, photo); }
    clear(this.photo); this.photo.appendChild(photo);
    this.kind.textContent = this.road ? 'Your machine' : inShed(id) ? 'Just for fun' : this.ctx.host.purse.has(`car:${id}`) ? 'Your bike' : 'On loan';
    this.name.textContent = CAR_SPEC[id].name; toggle(this.name, 'long', CAR_SPEC[id].name.length > 12);
  }
  private go() {
    if (this.road) {
      this.ctx.host.sound('select');
      this.ctx.ready({ spec: NOSE, from: 'hills', over: 'Hill climb  ·  One set of tyres', go: () => this.ctx.host.startStage(NOSE, { ghost: ghostOn() }) });
      return;
    }
    const hill = HILLS[this.index];
    this.ctx.host.sound('select'); this.ctx.host.startStage(hill, { ghost: ghostOn(), bike: this.bike });
  }
  place() { return this.road ? NOSE.place : HILLS[this.index].place; }
  says() { if (this.road) return [NOSE.name, this.name.textContent!, this.note.textContent!]; return [HILLS[this.index].name, CAR_SPEC[this.bike].name, 'Driving help', HELP_NAME[this.help], this.note.textContent!]; }
  nav(input: NavInput) {
    if (input === 'left' || input === 'right') this.pick(this.index + (input === 'left' ? -1 : 1));
    else if (input === 'tabL' || input === 'tabR') this.swap(input === 'tabL' ? -1 : 1);
    else if (input === 'up' || input === 'down') this.aid(input === 'up' ? 1 : -1);
    else if (input === 'ok' || input === 'start') this.go();
    else if (input === 'back') { this.ctx.host.sound('back'); this.ctx.open('race'); }
  }
}

export const altitude = (metres: number, units: 'mph' | 'kmh') => units === 'mph' ? Math.floor(metres / .3048) + ' ft' : Math.floor(metres) + ' m';

const result = { back: 'Over you go!', stuck: 'Out of puff!', out: 'Outside the tape', rock: 'Mind the gap!', top: 'On top!' };
const score = (m: Mark, units: 'mph' | 'kmh') => m.time === null ? altitude(m.height, units) : stageTime(m.time);

/** Small enough to leave the fall in view. The same buttons work the instant a ride ends. */
export class HillScore implements Screen {
  private board = h('div', 'board foc-plate-d rise');
  private round = h('div', 'round foc-plate-d rise');
  private spoken: string[] = [];
  private bar: ActionBar;
  readonly el: HTMLElement;
  constructor(private ctx: Ctx) {
    this.bar = new ActionBar(ctx);
    this.el = h('div', 'foc-screen foc-hill-end', h('div', 'foc-safe', this.board, this.round, this.bar.el));
  }
  show({ hill, ride, round, record }: HillResult) {
    const { units } = this.ctx.settings();
    const medal = inShed(ride.bike) ? null : ribbon(hill, ride);
    const target = inGarage(ride.bike) ? hill.beat[ride.bike] : 0;
    const next = !target ? 'Just for fun' : medal === 'gold' ? ride.time! < target ? 'Time beaten!' : 'Beat ' + stageTime(target)
      : medal === 'silver' ? 'Gold at the top' : medal === 'bronze' ? 'Silver at ' + hillTarget(hill.silver, units === 'mph') : 'Bronze at ' + hillTarget(hill.bronze, units === 'mph');
    this.spoken = medal ? [medal] : [];
    clear(this.board); clear(this.round);
    this.board.append(h('div', 'foc-label', result[ride.end]),
      h('div', 'jumbo', medal ? medalDisc(medal, undefined, 'bike') : null, score(ride, units)),
      h('div', 'next', record ? h('span', 'new', 'New best!  ') : null, next));
    const tries = round.tries, row = h('div', 'row');
    this.round.append(h('div', 'foc-label', tries.length === 3 ? 'Best of three' : 'Try ' + tries.length + ' of 3'), row);
    for (let i = 0; i < 3; i++) {
      const m = tries[i];
      row.appendChild(h('div', m === round.best ? 'mark high' : 'mark', m ? score(m, units) : '–'));
    }
  }
  enter() {
    const { host } = this.ctx;
    this.bar.set([{ label: 'Again', act: () => host.retry() }, { label: 'Replay', act: () => host.watchReplay() }, { label: 'Hills', act: () => host.quit() }]);
    const icons = ['reset', 'play', 'flag'] as const;
    this.bar.el.querySelectorAll('button').forEach((el, i) => el.prepend(icon(icons[i])));
  }
  nav(input: NavInput) {
    if (input === 'back') { this.ctx.host.sound('back'); this.ctx.host.quit(); }
    else if (input === 'start') this.ctx.host.retry();
    else this.bar.nav(input);
  }
  says() {
    const action = this.bar.el.querySelector('.is-focus')?.textContent;
    return [...this.spoken, action === 'Replay' ? 'Watch the replay' : action === 'Hills' ? 'Back' : 'Again'];
  }
}
