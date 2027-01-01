/**
 * "Ready?": the last page before every event. Which car, does its set-up suit this road, how much help? Go! is chosen already: whoever is happy with
 * everything presses once more and is off.
 */

import { CAR_SPEC, HELP_LEVELS, type HelpLevel, type PlaceId } from '../contracts.ts';
import { suits } from '../shared/fit.ts';
import type { Bike } from '../shared/bikes.ts';
import type { NavInput, UIScreen } from './types.ts';
import { Prompts, pageHead, type Ctx, type Plan, type Screen } from './core.ts';
import { css } from './css.ts';
import { monster } from '../shared/monsters.ts';
import { isStrip, wordFor } from '../shared/strip.ts';
import { inShed } from '../shared/shed.ts';
import { shedDoor, showDoor, trickFace, trickPic, trickWord } from './shed.ts';
import { carPhoto } from './cups.ts';
import { add, clear, h, s, svg, toggle } from './dom.ts';
import { HELP_LINE, HELP_NAME, machineWord, whereabouts } from './format.ts';
import { icon, thumb } from './glyphs.ts';
import { lookOf } from './portrait.ts';
import { fitWords, n1, path, stroke, thumbRow, thumbsFor, tyrePic } from './setup.ts';
import { BACK } from './downhill.ts';
import { ghostOn, roadFacts, wantGhost } from './stages.ts';

export const READY_CSS = css`
.foc-ready .col { width: 980u; top: 130u; }
.foc-ready .name { font: 600 104u/.95 'FOC Cond', sans-serif; letter-spacing: .012em; text-transform: uppercase; white-space: nowrap; margin-top: 14u; }
.foc-ready .foc-facts { margin: 26u 0 54u; min-height: 38u; white-space: nowrap; }
.foc-ready .over { display: flex; align-items: center; gap: 26u; } .foc-ready .foe { margin: -12u 0; color: #14110a; background: var(--sig); padding: 7u 14u 8u; border-radius: 6u; font: 600 25u/1 'FOC Cond', sans-serif; letter-spacing: .06em; text-transform: uppercase; white-space: nowrap; }
.foc-ready .cards { display: flex; gap: 18u; }
.foc-card4 { position: relative; width: 226u; height: 282u; pointer-events: auto; text-align: center; background: rgba(9,11,12,.66); border-radius: 12u; transition: transform .22s var(--ease), background .15s; }
.foc-card4::after { content: ''; position: absolute; inset: 0; border-radius: 12u; border: max(1.5px, 2u) solid rgba(243,240,232,.16); transition: border-color .15s; }
.foc-card4 .pic { position: absolute; left: 10u; right: 10u; width: calc(100% - 20u); top: 14u; height: 128u; opacity: .8; transition: opacity .15s; }
.foc-card4 div.pic { left: 0; right: 0; top: 0; width: auto; height: 152u; border-radius: 12u 12u 0 0; background: center 62% / cover no-repeat; overflow: hidden; }
.foc-card4 .shed-pic { position: absolute; inset: 0; background: #151819 center 62% / cover no-repeat; }
.foc-card4 .shed-pic[style*="background-image"] .foc-trick-pic { display: none; }
.foc-card4 .pic canvas { position: absolute; left: 0; top: 0; width: 100%; height: auto; }
.foc-card4 b { position: absolute; left: 0; right: 0; top: 164u; font: 600 38u/1 'FOC Cond', sans-serif; letter-spacing: .04em; text-transform: uppercase; white-space: nowrap; color: var(--ink); }
.foc-card4 .v { position: absolute; left: 0; right: 0; top: 216u; height: 46u; display: flex; justify-content: center; align-items: center; gap: 7u; font: 500 31u/1 'FOC Cond', sans-serif; letter-spacing: .06em; text-transform: uppercase; color: var(--dim); white-space: nowrap; }
.foc-card4 .v.long { font-size: 25u; letter-spacing: .025em; }
.foc.compact .foc-card4 .v.long { font-size: 20u; }
.foc-card4 .pic.ghost { color: var(--sig); padding: 10u; }
.foc-card4[aria-disabled=true] .pic { opacity: .4; }
.foc-card4 .v.gold { color: var(--gold); } .foc-card4 .v .foc-got { margin: 0; }
.foc-card4 .v i { width: 9u; height: 22u; border-radius: 2u; margin-right: -2u; background: rgba(243,240,232,.22); } .foc-card4 .v i.on { background: var(--sig); } .foc-card4 .v i:first-of-type { margin-left: 5u; }
.foc-card4 > .foc-thumb { position: absolute; right: -10u; top: -12u; width: 62u; height: 62u; z-index: 1; filter: drop-shadow(0 2u 6u rgba(0,0,0,.5)); }
.foc-card4 .lock { position: absolute; right: -10u; top: -12u; width: 58u; height: 58u; padding: 13u; border-radius: 50%; z-index: 1; background: #14181a; color: var(--ink); box-shadow: 0 2u 8u rgba(0,0,0,.6); } .foc-card4 .lock .foc-ico { display: block; width: 100%; height: 100%; }
.foc-card4.is-focus { background: rgba(20,23,25,.92); transform: translateY(-8u) scale(1.045); } .foc-card4.is-focus::after { border: max(3px, 6u) solid var(--sig); } .foc-card4.is-focus .pic { opacity: 1; }
.foc-card4.go { background: var(--sig); } .foc-card4.go .pic { opacity: 1; } .foc-card4.go b { color: #14110a; top: 160u; font: 700 104u/1 'FOC Cond', sans-serif; letter-spacing: .01em; }
.foc-card4.go.is-focus { background: #ffc832; } .foc-card4.go.is-focus::after { border-color: #fff; }
.foc-ready .foc-note { margin-top: 42u; font-size: 34u; color: var(--ink); max-width: 900u; min-height: 0; text-shadow: 0 1u 14u rgba(0,0,0,.9); }
.foc.compact .foc-ready .col { width: 780u; top: 58u; } .foc.compact .foc-ready .name { font-size: 62u; margin-top: 6u; } .foc.compact .foc-ready .foc-facts { margin: 12u 0 24u; min-height: 30u; gap: 26u; } .foc.compact .foc-ready .foe { font-size: 20u; padding: 5u 10u 6u; }
.foc.compact .foc-ready .cards { gap: 13u; } .foc.compact .foc-card4 { width: 180u; height: 212u; } .foc.compact .foc-card4 .pic { top: 10u; height: 98u; } .foc.compact .foc-card4 div.pic { top: 0; height: 116u; }
.foc.compact .foc-card4 b { top: 122u; font-size: 30u; } .foc.compact .foc-card4 .v { top: 160u; height: 38u; font-size: 25u; } .foc.compact .foc-card4 .v i { width: 7u; height: 17u; } .foc.compact .foc-card4 .foc-got .foc-thumb { width: 34u; height: 34u; } .foc.compact .foc-card4 > .foc-thumb { width: 48u; height: 48u; }
.foc.compact .foc-card4.go b { font-size: 82u; top: 118u; } .foc.compact .foc-ready .foc-note { font-size: 25u; margin-top: 22u; width: 1200u; max-width: none; }
`;

// ------------------------------------------------------------------------------------------------ the pictures, 206 x 118

/** the flag at the start, waving */
function flagPic(): SVGSVGElement {
  const at = (u: number, v: number): [number, number] => [62 + u * 118, 14 + v * 72 + Math.sin(u * 5.4) * 8 - u * 4], cell = (c: number, r: number) => {
    let d = ''; for (const [u, v] of [[c, r], [c + 0.5, r], [c + 1, r], [c + 1, r + 1], [c + 0.5, r + 1], [c, r + 1]] as const) { const p = at(u / 6, v / 4); d += (d ? 'L' : 'M') + n1(p[0]) + ' ' + n1(p[1]); } return d + 'Z';
  };
  const g = s('g', { transform: 'rotate(-5 103 59)' }); for (let c = 0; c < 6; c++) for (let r = 0; r < 4; r++) g.append(path(cell(c, r), (c + r) % 2 ? '#fffdf6' : '#14110a'));
  g.append(stroke('M58 8V116', '#14110a', 8)); return svg('0 0 206 118', 'pic', g);
}

/** a lifebuoy */
function buoyPic(): SVGSVGElement {
  const X = 103, Y = 59, g = s('g', { transform: `rotate(-22 ${X} ${Y})` }), ring = (r: number, tone: string, width: number, extra = {}) => s('circle', { cx: X, cy: Y, r, fill: 'none', stroke: tone, 'stroke-width': width, ...extra }), band = 2 * Math.PI * 38 / 8;
  g.append(ring(38, '#f6f2e6', 27), ring(38, '#e5352b', 27, { 'stroke-dasharray': `${n1(band)} ${n1(band)}`, 'stroke-dashoffset': n1(band / 2) }), ring(51.5, 'rgba(0,0,0,.28)', 3), ring(24.5, 'rgba(0,0,0,.34)', 3));
  for (const a of [45, 135, 225, 315]) g.append(stroke(`M${n1(X + Math.cos((a - 31) * Math.PI / 180) * 55)} ${n1(Y + Math.sin((a - 31) * Math.PI / 180) * 55)}Q${n1(X + Math.cos(a * Math.PI / 180) * 65)} ${n1(Y + Math.sin(a * Math.PI / 180) * 65)} ${n1(X + Math.cos((a + 31) * Math.PI / 180) * 55)} ${n1(Y + Math.sin((a + 31) * Math.PI / 180) * 55)}`, '#d8c79a', 4));
  return svg('0 0 206 118', 'pic', g);
}

// ------------------------------------------------------------------------------------------------ the page

interface Card { el: HTMLElement; /** what is read out for it */ say(): string; note(): string; act(): void }

export class ReadyScreen implements Screen {
  private door: HTMLElement;
  readonly el: HTMLElement;
  private prompts: Prompts;
  private over = h('div', 'over rise'); private name = h('div', 'name foc-shadow rise'); private facts = h('div', 'foc-facts rise'); private note = h('p', 'foc-note rise');
  private photo = h('div', 'pic'); private carName = h('div', 'v'); private tyre = h('div', ''); private thumbs = thumbRow(0); private wrong = thumb(false); private lock = h('div', 'lock', icon('lock')); private help = h('div', 'v');
  private row = h('div', 'cards rise');
  private bikePhoto = h('div', ''); private bikeName = h('div', 'v'); private ghost = h('div', 'v');
  private pictures = new Map<Bike, HTMLElement>();
  private roadCards: Card[]; private hillCards: Card[];
  private cards: Card[]; private index = 0; private shown = '';
  constructor(private ctx: Ctx, private plan: () => Plan) {
    this.door = shedDoor(ctx);
    const page = (to: 'garage' | 'setup' | 'help') => () => ctx.open(to, true), fit = () => ctx.settings().cars[ctx.settings().car].fit;
    const word = () => machineWord(ctx.settings().car).toLowerCase();
    const card = (cls: string, word: string, kids: Node[], say: () => string, note: () => string, act: () => void): Card => { const el = h('button', 'foc-card4 ' + cls, ...kids, h('b', '', word)); el.type = 'button'; return { el, say, note, act }; };
    const ride = () => this.plan().ride!;
    this.roadCards = [
      card('go', 'Go!', [flagPic()], () => 'Go!', () => {
        const { ride } = this.plan(); if (ride) return ride.hint;
        const id = ctx.settings().car;
        if (!monster(id) || ctx.host.shed?.tried(id)) return 'Hold on tight!';
        return ctx.device === 'touch' ? 'Tap the wheels to steer at the back too.' : ctx.device === 'gamepad' ? 'Press the left stick to steer at the back too.' : 'Press L to steer at the back too.';
      }, () => this.plan().go()),
      card('', '', [this.photo, this.carName], () => CAR_SPEC[ctx.settings().car].name, () => (this.plan().car ? `The ${word()} of your season. It drives on every road.` : `Choose your ${word()}, its paint and its ${inShed(ctx.settings().car) ? 'number' : 'tyres'}.`), () => { if (this.plan().car) ctx.host.sound('penalty'); else page('garage')(); }),
      card('', 'Set up', [this.tyre, h('div', 'v', this.thumbs)], () => inShed(ctx.settings().car) ? 'The shed' : `Set up the ${word()}`, () => {
        const id = ctx.settings().car; if (inShed(id)) return `Try the horn.  ·  ${trickWord(ctx, id)}`;
        const f = fit(), { spec } = this.plan(); if (f.tyres !== 'team' && f.tyres !== suits(spec).tyres) return 'These are the wrong tyres for this road!';
        const thumbs = thumbsFor(f, spec, this.ctx.settings()); return thumbs === 3 ? 'Just right for this road.' : fitWords(f) === 'Team' ? 'The team picks the tyres for you.' : thumbs === 2 ? 'Nearly perfect for this road.' : 'Another set-up would suit this road better.';
      }, () => inShed(ctx.settings().car) ? ctx.open('shed', true) : page('setup')()),
      card('', 'Help', [buoyPic(), this.help], () => this.plan().ride ? 'Hill help · ' + HELP_NAME[ride().help] : HELP_NAME[ctx.settings().help],
        () => this.plan().ride?.tip ?? HELP_LINE[ctx.settings().help], () => this.plan().ride ? this.change(3, 1) : page('help')()),
    ];
    this.hillCards = [
      this.roadCards[0]!,
      card('', 'Bike', [this.bikePhoto, this.bikeName], () => CAR_SPEC[ride().bike].name, () => {
        if (ride().bikes.length > 1) return inShed(ride().bike) ? 'No medals for a bike from the shed. Choose another bike here.' : 'Choose a bike for this hill.';
        return ride().kind === 'On loan' ? 'Borrow the Conker for free. You can win medals on it.' : 'This is your only bike for the hills.';
      }, () => this.change(1, 1)),
      card('', 'Ghost', [icon('ghost', 'pic ghost'), this.ghost], () => 'Ghost · ' + this.ghost.textContent,
        () => inShed(ride().bike) ? 'Shed bikes ride alone.' : 'Race your best ride when you have one.', () => this.change(2, 1)),
      this.roadCards[3]!,
    ];
    this.cards = this.roadCards;
    for (const group of [this.roadCards, this.hillCards]) group.forEach(({ el }, i) => {
      if (group === this.hillCards && this.roadCards[i] === group[i]) return;
      el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.focus(i); });
      el.addEventListener('click', () => { this.focus(i, false); this.act(); });
    });
    this.prompts = new Prompts(ctx); [this.over, this.name, this.facts].forEach((el, i) => el.style.setProperty('--i', String(i + 1))); this.note.style.setProperty('--i', '6');
    this.row.style.setProperty('--i', '4');
    this.el = h('div', 'foc-screen foc-page foc-ready', h('div', 'foc-shade left'), h('div', 'foc-safe', pageHead('Ready?', this.door), h('div', 'col', this.over, this.name, this.facts, this.row, this.note), this.prompts.el));
    this.refresh();
  }
  place(): PlaceId { return this.plan().spec.place; }
  refresh(): void {
    const { ride, car } = this.plan(); showDoor(this.ctx, this.door, !car && !ride);
    this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'left', label: 'Move' },
      ...ride ? [{ nav: 'up' as const, label: 'Change' }] : [],
      ...ride && ride.bikes.length > 1 ? [{ nav: 'tabL' as const, pair: 'tabR' as const, label: 'Bike', only: 'keys' as const }] : [],
      { nav: 'back', label: 'Back' }]);
  }
  enter(): void {
    const { ctx } = this, { spec, over, against, ride } = this.plan();
    this.cards = ride ? this.hillCards : this.roadCards;
    this.row.replaceChildren(...this.cards.map(c => c.el));
    clear(this.over); add(this.over, [h('div', 'foc-label sig', (over ?? whereabouts(spec)) + (spec.back ? '  ·  The other way' : '')), against ? h('div', 'foe', `You against ${against}`) : null]); this.name.textContent = ride?.down ? BACK : isStrip(spec) ? wordFor(spec, ctx.settings().units === 'mph') : spec.name;
    if (ride) {
      this.facts.replaceChildren(h('div', 'foc-fact', icon(ride.down ? 'down' : 'up'), ride.target),
        h('div', 'foc-fact', ride.hill.going), h('div', 'foc-fact', icon('flag'), ride.down ? 'Race to the line' : 'Three tries'));
      this.showBike(); this.helpBars(ride.help); this.focus(0, false); return;
    }
    const now = ctx.settings(), { fit } = now.cars[now.car], own = CAR_SPEC[now.car], wants = suits(spec).tyres, { portrait } = ctx;
    this.road(null);
    ctx.host.preview(spec).then(p => { if (this.plan().spec === spec) this.road(p); }, () => { /* the page works without */ });
    // the car as it stood in the garage a moment ago, in its own colours; otherwise its photograph
    const look = lookOf(now);
    if (portrait.look === look) { clear(this.photo); this.photo.style.backgroundImage = ''; this.photo.appendChild(portrait.el); }
    else if (this.shown !== now.car) {
      clear(this.photo); this.photo.style.backgroundImage = '';
      carPhoto(now.car, own.shed ? this.photo.appendChild(h('div', 'shed-pic', trickPic('door'))) : this.photo);
    }
    this.shown = portrait.look === look ? '' : now.car;
    this.cards[1]!.el.querySelector('b')!.textContent = machineWord(now.car);
    this.lock.remove(); if (this.plan().car) this.cards[1]!.el.appendChild(this.lock);
    const setup = this.cards[2]!.el; toggle(setup, 'fun', !!own.shed); setup.querySelector('b')!.textContent = own.shed ? 'The shed' : 'Set up';
    toggle(this.carName, 'long', own.name.length > 11);
    this.carName.textContent = own.name; toggle(this.carName, 'gold', own.paint !== 'colours');
    const wrong = fit.tyres !== 'team' && fit.tyres !== wants; clear(this.tyre);
    if (inShed(now.car)) { this.tyre.appendChild(trickFace(ctx, now.car)); this.thumbs.style.display = 'none'; }
    else { this.tyre.appendChild(tyrePic(wrong ? fit.tyres as typeof wants : wants)); this.thumbs.style.display = ''; thumbRow(thumbsFor(fit, spec, now), this.thumbs); }
    if (wrong) this.cards[2]!.el.appendChild(this.wrong as unknown as Node); else this.wrong.remove();
    this.helpBars(now.help);
    this.focus(0, false);
  }
  private helpBars(level: HelpLevel): void {
    clear(this.help); add(this.help, [HELP_NAME[level], ...(level === 'custom' ? [] : [1, 2, 3, 4, 5].map(i => h('i', i <= HELP_LEVELS.indexOf(level) ? 'on' : '')))]);
  }
  private showBike(): void {
    const ride = this.plan().ride!, id = ride.bike, name = CAR_SPEC[id].name;
    let picture = this.pictures.get(id);
    if (!picture) { this.pictures.set(id, picture = h('div', 'pic')); carPhoto(id, picture); }
    this.bikePhoto.replaceChildren(picture);
    this.cards[1]!.el.querySelector('b')!.textContent = ride.kind;
    this.cards[1]!.el.setAttribute('aria-label', 'Bike · ' + name + ' · ' + ride.kind);
    this.bikeName.textContent = name; toggle(this.bikeName, 'long', name.length > 11);
    this.ctx.host.showBike?.(id);
    this.showGhost();
  }
  private showGhost(): void {
    const fun = inShed(this.plan().ride!.bike);
    this.ghost.textContent = fun ? 'None' : ghostOn() ? 'On' : 'Off';
    this.cards[2]!.el.setAttribute('aria-disabled', String(fun));
  }
  private change(i: number, d: number): void {
    const ride = this.plan().ride!;
    if (i === 1) {
      if (ride.bikes.length < 2) { this.ctx.host.sound('penalty'); return; }
      ride.swap(d); this.showBike();
    } else if (i === 2) {
      if (inShed(ride.bike)) { this.ctx.host.sound('penalty'); return; }
      wantGhost(!ghostOn()); this.showGhost();
    } else {
      ride.aid(d); this.helpBars(ride.help);
    }
    this.ctx.host.sound('move'); this.focus(this.index, false);
    if (i === 3) this.note.textContent = ride.tip;
  }
  leave(next: UIScreen): void {
    if (this.cards === this.hillCards && next !== 'loading') this.ctx.host.showBike?.(null);
  }
  private road(p: Parameters<typeof roadFacts>[1]): void { const { spec } = this.plan(); clear(this.facts); this.facts.append(...roadFacts(spec, p, this.ctx.settings().units).slice(Number(isStrip(spec)) /* its name is its length */)); }
  private focus(i: number, sound = true): void {
    i = (i + this.cards.length) % this.cards.length; if (sound && i !== this.index) this.ctx.host.sound('move');
    this.index = i; this.cards.forEach((c, k) => toggle(c.el, 'is-focus', k === i)); this.note.textContent = this.cards[i]!.note();
  }
  private act(): void { if (!this.index || !this.plan().ride && (this.index !== 1 || !this.plan().car)) this.ctx.host.sound('select'); this.cards[this.index]!.act(); }
  says(): string[] { const c = this.cards[this.index]!; return [c.say(), c.note()]; }
  nav(input: NavInput): void {
    if (this.plan().ride) {
      if (input === 'tabL' || input === 'tabR') { this.change(1, input === 'tabL' ? -1 : 1); return; }
      if (input === 'up' || input === 'down') { this.change(this.index || 3, input === 'up' ? 1 : -1); return; }
    }
    if (input === 'tabL' && this.door.style.display !== 'none') { this.ctx.host.sound('select'); this.ctx.open('shed', true); return; }
    if (input === 'left') this.focus(this.index - 1); else if (input === 'right') this.focus(this.index + 1);
    else if (input === 'ok') this.act(); else if (input === 'start') { this.focus(0, false); this.act(); }
    else if (input === 'back') { this.ctx.host.sound('back'); this.ctx.back(); }
  }
}
