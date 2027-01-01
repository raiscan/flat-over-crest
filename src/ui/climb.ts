/** A hill and a bike. Neither choice changes the car parked in the hall. */
import type { HelpLevel } from '../contracts.ts';
import { NOSE } from '../shared/nose.ts';
import type { Bike } from '../shared/bikes.ts';
import { HILLS, hillTarget, solo } from '../shared/climb.ts';
import { inGarage, inShed, MOTORBIKES } from '../shared/shed.ts';
import { rosette } from '../game/downhill.ts';
import { BACK, downhillScore, FAIR } from './downhill.ts';
import { ribbon, type Mark, type HillResult } from '../game/climb.ts';
import { helpStep, medalWord, stageTime } from './format.ts';
import { ActionBar, pageHead, Prompts, type Ctx, type Screen } from './core.ts';
import { PurseTag } from './cups.ts';
import { trackStep, trackTile } from './tracks.ts';
import { css } from './css.ts';
import { clear, h, toggle } from './dom.ts';
import { icon, medalDisc } from './glyphs.ts';
import { ghostOn } from './stages.ts';
import type { NavInput } from './types.ts';

export const CLIMB_CSS = css`
.foc-hills .foc-note { max-width: 100%; }
.foc-hills .foc-track::before { background: linear-gradient(180deg, transparent 31%, rgba(5,8,9,.25) 55%, rgba(5,8,9,.9)); }
.foc-hills .going { position: absolute; bottom: 83u; left: 24u; color: var(--ink); }
.foc-hills .height, .foc-hills .lapel { position: absolute; top: 18u; left: 20u; display: flex; align-items: center; gap: 10u; font: 600 34u/1 'FOC Cond', sans-serif; padding: 9u 14u; background: #080b0dd9; border-radius: 6u; }
.foc-hills .lapel { left: auto; right: 20u; }
.foc-hills .lapel:empty { display: none; }
.foc-hills .lapel .foc-medal, .foc-hills .height .foc-ico { position: static; height: 34u; width: 34u; }
.foc-hills .height .foc-ico { color: var(--sig); }
.foc-hills .foc-track:disabled { filter: grayscale(.8); cursor: default; }
.foc-hills .foc-track:disabled::before { background: #06090ba8; }
.foc.compact .foc-hills .foc-note { max-width: 100%; }
.foc.compact .foc-hills .going { bottom: 50u; left: 14u; font-size: 17u; letter-spacing: .1em; }
.foc.compact .foc-hills .height, .foc.compact .foc-hills .lapel { left: 12u; top: 10u; padding: 5u 9u; font-size: 23u; gap: 6u; }
.foc.compact .foc-hills .lapel { left: auto; right: 12u; }
.foc.compact .foc-hills .lapel .foc-medal, .foc.compact .foc-hills .height .foc-ico { height: 23u; width: 23u; }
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
  off: 'Ease off just before the lip. Too much and over you go.',
  light: 'A little help with wheelspin. Watch the front wheel.',
  medium: 'Some help with the throttle. You pick the line and steer.',
  strong: 'The rider leans forward and catches the throttle. You steer.',
  extra: 'The rider helps you steer. Ease off at yellow.',
  full: 'Steer and hold Go. The rider helps keep both wheels down.',
  custom: 'Your own mix of help with wheelspin, slides and steering.',
};

/** The rider may try several hills on the same bike. The garage keeps its own choice. */
export class HillRide {
  bike: Bike = 'conker';
  bikes: Bike[] = [];
  hill = HILLS[0]!;
  down = false;
  private chosen = false;

  constructor(private ctx: Ctx) {}
  enter() {
    const { car } = this.ctx.settings();
    this.bikes = [...MOTORBIKES, 'secondwind'].filter(solo).filter(id => this.ctx.host.purse.has(`car:${id}`));
    if (!this.bikes.some(b => !inShed(b))) this.bikes.unshift('conker');
    // A shed bike only comes first when it is the one parked in the hall.
    if (!this.chosen || !this.bikes.includes(this.bike)) this.bike = solo(car) && this.bikes.includes(car) ? car : this.bikes.find(b => !inShed(b))!;
  }
  get help() { return this.ctx.host.hillBook?.help ?? this.ctx.settings().help; }
  get kind() { return inShed(this.bike) ? 'Just for fun' : this.ctx.host.purse.has(`car:${this.bike}`) ? 'Your bike' : 'On loan'; }
  get target() { return hillTarget(this.hill.rise, this.ctx.settings().units === 'mph'); }
  get hint() {
    if (this.bike === 'secondwind') return this.down ? 'Pedal left, right. Toot on the way down. First to the chalk wins!' : 'Pedal left, right. Toot on the hill!';
    return this.down ? DOWN : this.hill.hint;
  }
  get tip() {
    if (this.bike === 'secondwind') return this.help === 'full' ? 'Hold Go to pedal. Give the horn a toot on the hill.' : 'Pedal left, right, left. Toot on the hill. Too long and over you go.';
    if (this.down) return 'Use the brakes to keep both wheels down. Steer for the gaps.';
    return this.hill === FAIR && this.help === 'full' ? FAIR.hint : hints[this.help];
  }
  aid(d: number) {
    const book = this.ctx.host.hillBook;
    if (book) book.help = helpStep(this.help, d);
  }
  swap(d: number) {
    if (this.bikes.length < 2) return;
    this.chosen = true;
    this.bike = this.bikes[(this.bikes.indexOf(this.bike) + d + this.bikes.length) % this.bikes.length]!;
  }
}

const DOWN = 'First to the chalk wins. Go easy on the brakes. Even a tumble counts!';
const ROAD = 'From the lake to the stars. Pick any machine. One set of tyres all the way.';

export class HillsScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts;
  private purse: PurseTag;
  private ride: HillRide;
  private note = h('p', 'foc-note');
  private index = 0;
  private tiles = [...HILLS, FAIR, NOSE].map((spec, i) => {
    const down = i === HILLS.length, name = down ? BACK : spec.name;
    const el = trackTile(down ? 'climb-down' : spec.id, name, i), height = h('div', 'height'), best = h('div', 'lapel'), going = h('div', 'going foc-label foc-shadow');
    el.addEventListener('click', () => { if (!el.disabled) { this.focus(i, false); this.go(); } });
    el.append(going, height, best);
    return { el, spec, down, name, height, best, going };
  });

  constructor(private ctx: Ctx) {
    this.ride = new HillRide(ctx);
    this.prompts = new Prompts(ctx); this.purse = new PurseTag(ctx);
    this.el = h('div', 'foc-screen foc-page foc-tracks foc-hills', h('div', 'foc-shade full'), h('div', 'foc-safe',
      pageHead('Race / Hill climb', this.purse.el), h('div', 'tiles', ...this.tiles.map(t => t.el)), this.note, this.prompts.el));
    this.refresh();
  }
  enter() {
    const { units } = this.ctx.settings(), book = this.ctx.host.hillBook;
    this.purse.update(); this.ride.enter();
    this.tiles.forEach(({ el, spec, name, down, height, best, going }, i) => {
      clear(height); clear(best);
      if (spec === NOSE) {
        going.textContent = 'Road · All machines';
        height.append(icon('up'), h('span', '', altitude(706, units)));
        const record = this.ctx.host.record(NOSE.id);
        if (record?.medal) best.append(medalDisc(record.medal));
        if (record && Number.isFinite(record.best)) best.append(h('span', '', stageTime(record.best)));
      } else if (down) {
        const race = book?.down;
        el.disabled = !race?.open;
        going.textContent = el.disabled ? 'Reach the top of Hard Cheese' : 'Downhill · Bikes';
        if (el.disabled) height.append(icon('lock'), h('span', '', 'Locked'));
        else {
          height.append(icon('down'), h('span', '', hillTarget(FAIR.rise, units === 'mph')));
          if (race?.place) best.append(medalDisc(rosette(race.place), undefined, 'bike'));
          if (race?.fastest) best.append(h('span', '', stageTime(race.fastest.time)));
        }
      } else {
        const hill = HILLS[i]!, mark = book?.best(hill), medal = book?.medal(hill) ?? null;
        height.append(icon('up'), h('span', '', hillTarget(hill.rise, units === 'mph')));
        going.textContent = hill.going + ' · Bikes';
        if (mark || medal) best.append(medalDisc(medal, undefined, 'bike'), h('span', '', mark ? score(mark, units) : medalWord(medal)));
      }
      el.setAttribute('aria-label', [name, going.textContent, height.textContent, best.textContent].filter(Boolean).join('. '));
    });
    this.focus(this.tiles[this.index]!.el.disabled ? HILLS.indexOf(FAIR) : this.index, false);
  }
  refresh() { this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'left', label: 'Move' }, { nav: 'back', label: 'Back' }]); }
  private focus(i: number, sound = true) {
    if (sound && this.index !== i) this.ctx.host.sound('move');
    this.index = i; this.tiles.forEach(({ el }, j) => toggle(el, 'is-focus', i === j));
    const { spec, down } = this.tiles[i]!;
    this.note.textContent = spec === NOSE ? ROAD : down ? DOWN : HILLS[i]!.hint;
  }
  private go() {
    const { spec, down, el } = this.tiles[this.index]!, { ctx, ride } = this;
    if (el.disabled) return;
    ctx.host.sound('select');
    if (spec === NOSE) {
      ctx.ready({ spec, from: 'hills', over: 'Hill climb  ·  One set of tyres', go: () => { ctx.suit(spec); ctx.host.startStage(spec, { ghost: ghostOn() }); } });
      return;
    }
    ride.hill = down ? FAIR : HILLS[this.index]!; ride.down = down;
    ctx.ready({ spec, ride, from: 'hills', over: down ? 'Hill climb  ·  Hard Cheese' : 'Hill climb  ·  Bikes',
      go: () => ctx.host.startStage(spec, { ghost: ghostOn(), bike: ride.bike, ...(down && { down: true }) }) });
  }
  place() { return this.tiles[this.index]!.spec.place; }
  says() {
    const { name, going, height, best } = this.tiles[this.index]!;
    return [name, going.textContent!, height.textContent!, best.textContent!, this.note.textContent!].filter(Boolean);
  }
  nav(input: NavInput) {
    if (input === 'left' || input === 'right' || input === 'up' || input === 'down') this.focus(trackStep(this.index, input, this.tiles));
    else if (input === 'ok' || input === 'start') this.go();
    else if (input === 'back') { this.ctx.host.sound('back'); this.ctx.open('race'); }
  }
}

export const altitude = (metres: number, units: 'mph' | 'kmh') => units === 'mph' ? Math.floor(metres / .3048) + ' ft' : Math.floor(metres) + ' m';

const result = { home: 'Over the line!', cheese: 'Hard cheese!', back: 'Over you go!', stuck: 'Out of puff!', out: 'Outside the tape', rock: 'Mind the gap!', top: 'On top!' };
const score = (m: Mark, units: 'mph' | 'kmh') => m.time === null ? altitude(m.height, units) : stageTime(m.time);

/** Small enough to leave the fall in view. The same buttons work the instant a ride ends. */
export class HillScore implements Screen {
  private board = h('div', 'board foc-plate-d rise');
  private round = h('div', 'round foc-plate-d rise');
  private spoken: string[] = [];
  private returnRace?: () => void;
  private tries = 0;
  private bar: ActionBar;
  readonly el: HTMLElement;
  constructor(private ctx: Ctx) {
    this.bar = new ActionBar(ctx);
    this.el = h('div', 'foc-screen foc-hill-end', h('div', 'foc-safe', this.board, this.round, this.bar.el));
  }
  show(data: HillResult) {
    this.returnRace = undefined;
    if ('down' in data) { this.tries = data.tries ?? 3; this.spoken = downhillScore(this.board, this.round, data); return; }
    const { hill, ride, round, record } = data; this.tries = round.tries.length;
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
    if (ride.planks) this.board.append(h('div', 'next new', ride.bike === 'secondwind' ? 'Front wheel up? Stop pedalling!' : 'Front wheel up? Let go of the gas!'));
    const tries = round.tries, row = h('div', 'row');
    this.round.append(h('div', 'foc-label', tries.length === 3 ? 'Best of three' : 'Try ' + tries.length + ' of 3'), row);
    for (let i = 0; i < 3; i++) {
      const m = tries[i];
      row.appendChild(h('div', m === round.best ? 'mark high' : 'mark', m ? score(m, units) : '–'));
    }
    if (hill.hill === 'cheese' && round.best?.time != null && !this.ctx.host.privateer?.driving) {
      if (tries.length === 3) this.returnRace = () => this.ctx.host.startStage(hill, { bike: ride.bike, ghost: ghostOn(), down: true });
      else if (ride.time !== null) this.round.appendChild(h('div', 'next new', 'Race them down in Hills'));
    }
  }
  enter() {
    const { host } = this.ctx;
    if (host.privateer?.driving) { // one entry, three tries, and then the prizes
      const left = this.tries < 3;
      this.bar.set([...(left ? [{ label: 'Next try', act: () => host.retry() }] : []), { label: left ? 'That will do' : 'To the prizes', act: () => host.privateer.handIn?.() }]);
      return;
    }
    const choices = [{ label: 'Again', act: () => host.retry() }, { label: 'Replay', act: () => host.watchReplay() }, { label: 'Hills', act: () => host.quit() }];
    if (this.returnRace) choices.splice(1, 0, { label: BACK, act: this.returnRace });
    this.bar.set(choices);
    const icons = this.returnRace ? ['reset', 'down', 'play', 'flag'] as const : ['reset', 'play', 'flag'] as const;
    this.bar.el.querySelectorAll('button').forEach((el, i) => el.prepend(icon(icons[i])));
  }
  nav(input: NavInput) {
    if (this.ctx.host.privateer?.driving && (input === 'back' || input === 'start')) { if (input === 'start') this.bar.nav('ok'); }
    else if (input === 'back') { this.ctx.host.sound('back'); this.ctx.host.quit(); }
    else if (input === 'start') this.ctx.host.retry();
    else this.bar.nav(input);
  }
  says() {
    const action = this.bar.el.querySelector('.is-focus')?.textContent;
    return [...this.spoken, action === 'Replay' ? 'Watch the replay' : action === 'Hills' ? 'Back' : action === BACK ? 'Race' : 'Again'];
  }
}
