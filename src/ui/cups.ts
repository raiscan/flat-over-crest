/** Coins and cups: the purse in the corner, the page with all the cups, and the moment a prize is unwrapped. */

import { CARS, CAR_SPEC, FIRST, OPEN, type CarId, type StageSpec } from '../contracts.ts';
import { LEVELS, wonIn } from '../shared/career.ts';
import { fetchBytes } from '../shared/files.ts';
import { CUPS, CUP_PAY, PRIZE, SECRET, gradeOf, type CupId, type Grade, type Reward } from '../shared/prizes.ts';
import { CROSS_PRIZE, PRIZE_CAR } from '../shared/rwc.ts';
import { pointed } from './aloud.ts';
import type { NavInput } from './types.ts';
import { plate } from './career.ts';
import { ActionBar, Prompts, pageHead, type Ctx, type Screen } from './core.ts';
import { css } from './css.ts';
import { add, clear, h, setText, toggle } from './dom.ts';
import { CUP_NAME, coins } from './format.ts';
import { coin, darkCar, globe, icon, medalDisc, shownMedal, trophy } from './glyphs.ts';
import { DUST_LINE } from './dust.ts';
import { seriesLine } from './rwc.ts';
import { classOf } from '../shared/dust.ts';
import { motorbike } from '../shared/shed.ts';
import { dustBadge, shield, type Series } from './shields.ts';
import { Shots } from './stages.ts';

export const CUPS_CSS = css`
.foc-purse { display: inline-flex; align-items: center; gap: 12u; font: 600 44u/1 'FOC Cond', sans-serif; margin: -10u 0 -6u; }
.foc-coin { width: 40u; height: 40u; }
.foc-purse.pop .foc-coin { animation: foc-pop .35s cubic-bezier(.3,2.2,.5,1); }
@keyframes foc-pop { from { transform: scale(1.5); } to { transform: none; } }
.foc-earned { display: flex; flex-direction: column; gap: 22u; --coin: 84u; --cup: 128u; --word: 62u; }
.foc-earned .pay { display: flex; gap: 10u; height: var(--coin); }
.foc-earned .foc-coin { width: var(--coin); height: var(--coin); animation: foc-coin .5s cubic-bezier(.3,1.6,.5,1) both; }
@keyframes foc-coin { from { opacity: 0; transform: translateY(-150u) rotate(-90deg); } to { opacity: 1; transform: none; } }
.foc-earned .cup { display: flex; align-items: center; gap: 24u; font: 600 var(--word)/1 'FOC Cond', sans-serif; letter-spacing: .03em; text-transform: uppercase; animation: foc-pop .6s cubic-bezier(.3,2.2,.5,1) both; }
.foc-earned .cup .foc-cup { width: var(--cup); height: var(--cup); }
.foc-earned .cup .foc-coin { width: calc(var(--coin)*.62); height: calc(var(--coin)*.62); animation: none; }
.foc-earned .cup span { display: inline-flex; align-items: center; gap: 10u; color: var(--gold); }
.foc.compact .foc-earned { gap: 10u; --coin: 52u; --cup: 74u; --word: 38u; } .foc.compact .foc-earned .cup { gap: 14u; }
.foc-earned.pair { gap: 12u; --cup: 98u; --word: 50u; } .foc.compact .foc-earned.pair { gap: 6u; --coin: 48u; --cup: 56u; --word: 30u; }
.foc-menu .foc-purse { position: absolute; right: 0; top: 66u; margin: 0; text-shadow: 0 0 10u rgba(0,0,0,.8); }
.foc-cups .shelf { position: absolute; left: 0; right: 0; top: 124u; display: grid; grid-template-columns: repeat(var(--cols), 1fr); gap: 18u; }
.foc-cupcard { position: relative; height: 640u; pointer-events: auto; background: #0c0f11; border-radius: 10u; overflow: hidden; text-align: center; opacity: .72; transition: transform .22s var(--ease), opacity .2s; }
.foc-cupcard::after { content: ''; position: absolute; inset: 0; border-radius: 10u; border: max(1.5px, 2u) solid rgba(243,240,232,.2); }
.foc-cupcard.is-focus { opacity: 1; transform: translateY(-8u) scale(1.03); }
.foc-cupcard.is-focus::after { border: max(3px, 6u) solid var(--sig); }
.foc-cupcard .place, .foc-cupcard .car { position: absolute; left: 0; right: 0; background: #15191c center / cover no-repeat; }
.foc-cupcard .place { top: 0; height: 236u; }
.foc-cupcard .place::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(12,15,17,.05) 30%, #0c0f11 100%); }
.foc-cupcard .car { bottom: 0; height: 196u; }
.foc-cupcard .car::before { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, #0c0f11 0%, rgba(12,15,17,0) 34%, rgba(12,15,17,0) 62%, rgba(8,10,11,.86) 100%); }
.foc-cupcard .big .foc-cup { position: absolute; left: 50%; top: 58u; width: 196u; height: 196u; margin-left: -98u; filter: drop-shadow(0 6u 16u rgba(0,0,0,.65)); }
.foc-cupcard .name { position: absolute; left: 0; right: 0; top: 272u; font: 600 40u/1 'FOC Cond', sans-serif; letter-spacing: .03em; text-transform: uppercase; }
.foc-cupcard .got { position: absolute; left: 0; right: 0; top: 328u; display: flex; justify-content: center; gap: 14u; }
.foc-cupcard .got > * { width: 62u; height: 62u; }
.foc-cupcard .got.five { gap: 6u; } .foc-cupcard .got.five > * { width: 38u; height: 38u; margin-top: 12u; }
.foc-cupcard .prize { position: absolute; left: 0; right: 0; bottom: 14u; z-index: 1; display: flex; align-items: center; justify-content: center; gap: 12u; font: 600 40u/1 'FOC Cond', sans-serif; letter-spacing: .05em; text-transform: uppercase; }
.foc-cupcard .prize .foc-ico { width: 28u; height: 28u; opacity: .8; }
.foc-cupcard.coins .place { height: 100%; } .foc-cupcard.coins .car { display: none; }
.foc-cupcard.mine .prize { color: var(--good); }
.foc-cups .foc-note { position: absolute; left: 0; bottom: 64u; font-size: 36u; color: var(--ink); max-width: 1500u; min-height: 0; }
.foc.compact .foc-purse { font-size: 34u; margin: -6u 0 -4u; } .foc.compact .foc-coin { width: 30u; height: 30u; } .foc.compact .foc-menu .foc-purse { top: 50u; margin: 0; }
.foc-secrets { position: absolute; right: 0; bottom: 54u; display: flex; gap: 14u; align-items: flex-end; } .foc-dark { width: 128u; height: 64u; color: #1b2126; filter: drop-shadow(0 0 1.5u #8b949b); } .foc-dark.won { color: var(--good); }
.foc.compact .foc-secrets { bottom: 44u; gap: 8u; } .foc.compact .foc-dark { width: 84u; height: 42u; }
.foc.compact .foc-cups .shelf { top: 64u; gap: 12u; } .foc.compact .foc-cupcard { height: 384u; }
.foc.compact .foc-cupcard .place { height: 136u; } .foc.compact .foc-cupcard .car { height: 118u; } .foc.compact .foc-cupcard .big .foc-cup { width: 118u; height: 118u; margin-left: -59u; top: 34u; }
.foc.compact .foc-cupcard .name { top: 164u; font-size: 29u; } .foc.compact .foc-cupcard .got { top: 202u; } .foc.compact .foc-cupcard .got > * { width: 46u; height: 46u; } .foc.compact .foc-cupcard .got.five > * { width: 26u; height: 26u; margin-top: 8u; }
.foc.compact .foc-cupcard .prize { font-size: 29u; bottom: 9u; } .foc.compact .foc-cups .foc-note { font-size: 26u; bottom: 50u; }
.foc-cups .many .name { font-size: 36u; } .foc.compact .foc-cups .many .name { font-size: 26u; } /* so that the longest name keeps off the edges */
.foc-cups .two .foc-cupcard { height: 336u; } .foc-cups .two .place { height: 160u; } .foc-cups .two .car { height: 92u; } .foc-cups .two .coins .place { height: 100%; }
.foc-cups .two .big .foc-cup { width: 136u; height: 136u; margin-left: -68u; top: 16u; } .foc-cups .two .name { top: 164u; font-size: 34u; } .foc-cups .two .got { top: 204u; } .foc-cups .two .got > * { width: 44u; height: 44u; } .foc-cups .two .got.five > * { width: 34u; height: 34u; margin-top: 5u; }
.foc-cups .two .prize { font-size: 32u; bottom: 9u; }
/* the two championships are the biggest: they come last, one in each row */
.foc-cups .shelf.doors { grid-template-columns: repeat(var(--cols), 1fr) 1.55fr; } .foc-cups .doors .foc-cupcard { grid-column: auto; } .foc-cups .foc-cupcard.door { grid-column: calc(var(--cols) + 1); grid-row: calc(var(--i) - var(--n)); background: radial-gradient(circle at 50% 40%, #2a3238, #0c0f11 78%); display: grid; place-items: center; } .foc-cups .foc-cupcard.door.whole { grid-row: 1; } .foc-cups .two .foc-cupcard.door.whole { grid-row: 1 / span 2; height: auto; }
.foc-cups .shelf.doors { grid-template-columns: repeat(var(--cols), 1fr) 1.36fr 1.36fr; } .foc-cups .foc-cupcard.door.far { grid-column: calc(var(--cols) + 2); }
.foc-cupcard.door .foc-shield { width: 84%; height: auto; filter: drop-shadow(0 8u 22u rgba(0,0,0,.6)); } .foc-cupcard.door .state { position: absolute; left: 0; right: 0; bottom: 14u; font: 600 30u/1 'FOC Cond', sans-serif; letter-spacing: .05em; text-transform: uppercase; color: var(--dim); } .foc-cupcard.door.mine .state { color: var(--good); }
.foc.compact .foc-cupcard.door .state { font-size: 20u; bottom: 8u; } .foc.compact .foc-cupcard.door .foc-shield { width: 74%; }
.foc-cups .two.doors .name { font-size: 27u; letter-spacing: 0; white-space: nowrap; } .foc.compact .foc-cups .two.doors .name { font-size: 18u; }
/* the short cards have no room for a car and its name: the car it is, with a lock or a tick; the line below says the name */
.foc:not(.compact) .foc-cups .two .foc-cupcard:not(.coins) .prize { left: auto; right: 9u; width: 46u; height: 46u; border-radius: 50%; background: rgba(8,10,11,.84); font-size: 0; gap: 0; }
.foc.compact .foc-cups .two .foc-cupcard { height: 186u; } .foc.compact .foc-cups .two .place { height: 96u; } .foc.compact .foc-cups .two .car { display: none; } .foc.compact .foc-cups .two .coins .place { height: 100%; }
.foc.compact .foc-cups .two .big .foc-cup { width: 72u; height: 72u; margin-left: -36u; top: 8u; } .foc.compact .foc-cups .two .name { top: 84u; font-size: 23u; } .foc.compact .foc-cups .two .got { top: 111u; } .foc.compact .foc-cups .two .got > * { width: 28u; height: 28u; } .foc.compact .foc-cups .two .got.five > * { width: 22u; height: 22u; margin-top: 3u; }
.foc.compact .foc-cups .two .prize { font-size: 23u; bottom: 7u; }

/* ---------- a prize */
.foc-prize .curtain { position: absolute; inset: 0; background: radial-gradient(circle at 50% 46%, #232a2f, #07090a 62%); transition: opacity .7s ease; }
.foc-prize.open .curtain { opacity: 0; }
.foc-prize .won { position: absolute; left: 0; right: 0; top: 50%; transform: translateY(-54%); text-align: center; transition: opacity .3s ease; }
.foc-prize.open .won { opacity: 0; }
.foc-prize .won .foc-cup { width: 430u; height: 430u; margin: 0 auto 30u; animation: foc-pop .8s cubic-bezier(.3,2.2,.5,1); filter: drop-shadow(0 0 60u rgba(255,201,60,.35)); }
.foc-prize .won .foc-plate { width: 300u; height: 344u; margin: 0 auto 44u; animation: foc-pop .8s cubic-bezier(.3,2.2,.5,1); } .foc-prize .won .foc-plate b { font-size: 296u; } .foc-prize .won .foc-plate small { font-size: 44u; }
.foc-prize .won .foc-dark { width: 620u; height: 310u; margin: 0 auto 30u; } .foc.compact .foc-prize .won .foc-dark { width: 340u; height: 170u; }
.foc-prize .won p { font: 500 46u/1.2 'FOC Cond', sans-serif; letter-spacing: .04em; margin-top: 12u; }
.foc-prize .show { position: absolute; left: 0; top: 96u; opacity: 0; transform: translateX(-60u); transition: opacity .4s ease .35s, transform .7s var(--ease) .35s; }
.foc-prize.open .show { opacity: 1; transform: none; }
.foc-prize .show .foc-label { color: var(--sig); font-size: 40u; letter-spacing: .1em; }
.foc-prize .show b { display: block; font: 700 250u/.92 'FOC Cond', sans-serif; text-transform: uppercase; margin: 14u 0 0 -8u; text-shadow: 0 3u 26u rgba(0,0,0,.6); }
.foc-prize .show p { font-size: 34u; margin-top: 20u; max-width: 640u; text-shadow: 0 1u 12u rgba(0,0,0,.8); }
.foc-prize .foc-actions { animation: none !important; opacity: 0; visibility: hidden; } .foc-prize.open .foc-actions { opacity: 1; visibility: visible; transition: opacity .4s ease 1s, visibility 0s 1s; }
.foc-bits { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.foc-bits i { position: absolute; top: -40u; width: 15u; height: 26u; animation: foc-fall linear both; }
@keyframes foc-fall { from { transform: translate3d(0, 0, 0) rotate3d(1, .4, .2, 0deg); } to { transform: translate3d(var(--dx), 1200u, 0) rotate3d(1, .4, .2, var(--turn)); } }
.foc.compact .foc-prize .won .foc-cup { width: 230u; height: 230u; margin-bottom: 14u; } .foc.compact .foc-prize .won .foc-plate { width: 172u; height: 200u; margin-bottom: 22u; } .foc.compact .foc-prize .won .foc-plate b { font-size: 170u; } .foc.compact .foc-prize .won .foc-plate small { font-size: 26u; } .foc.compact .foc-prize .won p { font-size: 34u; } .foc.compact .foc-prize .show { top: 56u; } .foc.compact .foc-prize .show b { font-size: 140u; } .foc.compact .foc-prize .show p { font-size: 26u; max-width: 480u; } .foc.compact .foc-prize .show .foc-label { font-size: 30u; }
@media (prefers-reduced-motion: reduce) { .foc-bits { display: none; } }
`;

/** how many coins there are, for the corner of a page */
export class PurseTag {
  readonly el: HTMLElement;
  private n = h('span', '', '');
  constructor(private ctx: Ctx) { this.el = h('div', 'foc-purse', coin(), this.n); this.update(); }
  update(shown = this.ctx.host.purse.coins): void {
    const text = String(shown), more = this.n.textContent !== '' && text !== this.n.textContent; setText(this.n, text);
    if (more) { this.el.classList.remove('pop'); void this.el.offsetWidth; this.el.classList.add('pop'); }
  }
}

/** what a run has brought: the coins fall one after the other, each with its ring, and then the cups */
export class Payout {
  readonly el = h('div', 'foc-earned');
  private steps: [ms: number, what: () => void][] = [];
  private timer = 0;
  constructor(private ctx: Ctx, private purse: PurseTag) {}
  pay(reward: Reward): void {
    this.clear(); this.el.classList.toggle('pair', reward.cups.length > 1);
    const { host } = this.ctx, row = this.el.appendChild(h('div', 'pay')), total = reward.run + reward.best + (reward.beaten ?? 0) + (reward.car ?? 0);
    let have = host.purse.coins - total - reward.cups.reduce((n, c) => n + c.coins, 0); this.purse.update(have);
    for (let i = 0; i < total; i++) this.steps.push([i ? 210 : 900, () => { row.appendChild(coin()); this.purse.update(++have); host.sound('coin'); }]);
    for (const c of reward.cups) this.steps.push([700, () => {
      this.el.appendChild(h('div', 'cup', c.coins ? h('span', '', `+${c.coins}`, coin()) : null, (CUP_NAME[c.id as CupId] ?? c.id) + '!', trophy(c.grade))); this.purse.update(have += c.coins); host.sound('medal');
    }]);
    this.next();
  }
  private next(): void { const step = this.steps[0]; if (step) this.timer = window.setTimeout(() => { this.steps.shift(); step[1](); this.next(); }, step[0]); }
  clear(): void { clearTimeout(this.timer); this.steps.length = 0; clear(this.el); this.purse.update(); }
}

/** a small photograph of a car, taken in the hall; the box stays dark if there is none, or none yet */
export function carPhoto(id: CarId, el: HTMLElement): void {
  if (!CAR_SPEC[id].soon) fetchBytes(`ui/cars/${id}.webp`).then(b => { el.style.backgroundImage = `url(${URL.createObjectURL(new Blob([b], { type: 'image/webp' }))})`; }, () => { /* the name says it all */ });
}

/** paper from the ceiling */
export function confetti(n = 90): HTMLElement {
  const box = h('div', 'foc-bits'), tones = ['#ffc93c', '#ff5a4a', '#5fdc7c', '#58b7ff', '#f3f0e8', '#e0608e'], r = Math.random;
  for (let i = 0; i < n; i++) {
    const bit = h('i'); bit.style.cssText = `left:${(r() * 100).toFixed(1)}%;background:${tones[i % tones.length]};animation-duration:${(2.6 + r() * 2.4).toFixed(2)}s;animation-delay:${(r() * 1.6).toFixed(2)}s`;
    bit.style.setProperty('--dx', `calc(var(--u)*${Math.round(r() * 300 - 150)})`); bit.style.setProperty('--turn', `${Math.round(500 + r() * 1500)}deg`); box.appendChild(bit);
  }
  return box;
}

// ------------------------------------------------------------------------------------------------ all the cups

export class CupsScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts;
  private purse: PurseTag;
  private note = h('p', 'foc-note rise');
  /** three cars in the dark; what is won comes into the light */ private secrets = h('div', 'foc-secrets rise');
  private cards: { id: CupId; el: HTMLElement; cup: HTMLElement; got: HTMLElement; prize: HTMLElement }[];
  /** the championships, and Dust Run, each behind its shield */ private doors: { series: Series | 'dust'; el: HTMLElement; state: HTMLElement }[];
  /** counts the cups first, then the shields */ private index = 0;
  constructor(private ctx: Ctx) {
    this.prompts = new Prompts(ctx); this.purse = new PurseTag(ctx); this.note.style.setProperty('--i', '8');
    const series: (Series | 'dust')[] = ctx.host.rxwc.roads.length ? ['rwc', 'rxwc', 'dust'] : ['rwc', 'dust'], press = (el: HTMLElement, i: number) => {
      el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.focus(i, false); });
      el.addEventListener('click', () => { if (ctx.device === 'touch' && this.index !== i) this.focus(i); else { this.focus(i, false); this.go(); } });
    };
    this.doors = series.map((q, i) => { const state = h('div', 'state'), el = h('button', 'foc-cupcard door rise' + (q === 'dust' ? ' whole far' : series.length < 3 ? ' whole' : ''), q === 'dust' ? dustBadge() : shield(q), state); el.type = 'button'; el.style.setProperty('--i', String(CUPS.length + i + 1)); el.style.setProperty('--n', String(CUPS.length)); press(el, CUPS.length + i); return { series: q, el, state }; });
    this.cards = CUPS.map((id, i) => {
      const place = h('div', 'place'), car = h('div', 'car'), cup = h('div', 'big'), got = h('div', 'got' + (id === 'all' ? ' five' : '')), prize = h('div', 'prize');
      const prizeCar = PRIZE[id], el = h('button', 'foc-cupcard rise' + (prizeCar ? '' : ' coins'), place, car, cup, h('div', 'name', CUP_NAME[id]), got, prize); el.type = 'button'; el.style.setProperty('--i', String(i + 1));
      press(el, i);
      Shots.url(ctx.host.stages.find(s => s.place === id)?.id ?? 'jarvi-2').then(url => { place.style.backgroundImage = `url(${url})`; }, () => { /* dark, then */ }); if (prizeCar) carPhoto(prizeCar, car);
      return { id, el, cup, got, prize };
    });
    const n = CUPS.length, cols = this.cols = n > 7 ? Math.ceil(n / 2) : n, shelf = h('div', 'shelf doors' + (n > 7 ? ' two' : n > 6 ? ' many' : ''), ...this.cards.map(c => c.el), ...this.doors.map(c => c.el)); shelf.style.setProperty('--cols', String(cols));
    this.el = h('div', 'foc-screen foc-cups', h('div', 'foc-shade full'), h('div', 'foc-safe', pageHead('Race / Cups', this.purse.el), shelf, this.note, this.secrets, this.prompts.el));
    this.refresh();
  }
  private cols: number;
  private medals(id: CupId) { return this.ctx.host.stages.filter(s => s.place === id).map(s => shownMedal(this.ctx.host.record(s.id))); }
  refresh(): void { this.prompts.set([{ nav: 'ok', label: 'Go there' }, { nav: 'left', label: 'Move' }, { nav: 'back', label: 'Back' }]); }
  enter(): void {
    const { purse } = this.ctx.host; this.purse.update(); clear(this.secrets); add(this.secrets, CARS.filter(id => CAR_SPEC[id].fan).map(id => darkCar(id, purse.owns(`car:${id}`))));
    for (const { id, el, cup, got, prize } of this.cards) {
      const car = PRIZE[id], grade = purse.cups[id], mine = car ? purse.has(`car:${car}`) : grade === 3; clear(cup); cup.appendChild(trophy(grade)); clear(got); clear(prize); toggle(el, 'mine', mine);
      add(got, id === 'all' ? FIRST.map(p => trophy(purse.cups[p])) : this.medals(id).map(m => medalDisc(m)));
      add(prize, car ? [icon(mine ? 'check' : 'lock'), CAR_SPEC[car].name] : mine ? [icon('check'), 'Golden'] : [coin(), String(CUP_PAY[3] - CUP_PAY[grade])]);
    }
    for (const { series, el, state } of this.doors) { if (series === 'dust') { const { on, over, best, roads } = this.ctx.host.dust, won = Object.values(best).some(Boolean); toggle(el, 'mine', won); setText(state, on && !over ? `Stage ${Math.min(roads.length, on.runs.length + 1)} of ${roads.length}` : won ? 'Won!' : over ? '' : 'New!'); continue; } const { on, won, roads } = this.ctx.host[series], golds = Object.keys(on?.times ?? {}).length; toggle(el, 'mine', !!won); setText(state, on ? `${golds} of ${roads.length} ${series === 'rwc' ? 'gold' : 'won'}` : won ? 'Won!' : ''); }
    this.focus(this.index, false);
  }
  private focus(i: number, sound = true): void {
    const d = CUPS.length, n = d + this.doors.length; i = (i + n) % n; if (sound && i !== this.index) this.ctx.host.sound('move'); this.index = i;
    this.cards.forEach((c, k) => toggle(c.el, 'is-focus', k === i)); this.doors.forEach((c, k) => toggle(c.el, 'is-focus', d + k === i)); setText(this.note, i < d ? this.words(CUPS[i]!) : this.doors[i - d]!.series === 'dust' ? DUST_LINE : seriesLine(this.doors[i - d]!.series as Series));
  }
  private words(id: CupId): string {
    const { purse } = this.ctx.host, grade = purse.cups[id], car = PRIZE[id], { name, soon } = car ? CAR_SPEC[car] : { name: '', soon: false }, left = id === 'all' ? FIRST.filter(p => !purse.cups[p]).length : this.medals(id).filter(m => !m).length;
    const prize = !car ? `A golden cup brings ${coins(CUP_PAY[3])}!` : soon ? `The prize is the ${name}. It is still being built.` : `The prize is the ${name}!`;
    if (!grade) return (id === 'all' ? left === 5 ? OPEN.length > 5 ? 'Win the first five cups. ' : 'Win all five cups. ' : `${left === 1 ? 'One cup' : left + ' cups'} to go. ` : left === 1 ? 'One medal to go. ' : 'Win a medal on both roads. ') + prize;
    if (grade === 3) return 'A golden cup. Nobody can do it better.';
    return (!car ? '' : soon ? prize + ' ' : `The ${name} is yours. `) + `${id === 'all' ? 'Five golden cups make' : this.medals(id).length > 1 ? 'Two gold medals make' : 'A gold medal makes'} this cup golden: ${coins(CUP_PAY[3] - CUP_PAY[grade])}.`;
  }
  /** to the road that is still missing something */
  private go(): void {
    const { host } = this.ctx, id = CUPS[this.index]; if (!id) { host.sound('select'); this.ctx.open(this.doors[this.index - CUPS.length]!.series); return; }
    const place = id !== 'all' ? id : FIRST.reduce((a, b) => (host.purse.cups[b] < host.purse.cups[a] ? b : a));
    const roads = host.stages.filter(s => s.place === place), grade = (s: StageSpec) => gradeOf(host.record(s.id)?.medal);
    host.sound('select'); this.ctx.consider(roads.reduce((a, b) => (grade(b) < grade(a) ? b : a))); this.ctx.open('stages', true);
  }
  nav(input: NavInput): void {
    const n = CUPS.length, k = this.index - n;
    if (input === 'left') this.focus(this.index - 1); else if (input === 'right') this.focus(this.index + 1);
    else if (input === 'up' || input === 'down') { // to the other row
      const way = input === 'up' ? -1 : 1, to = this.index + way * (k < 0 ? this.cols : 1); if (k < 0 ? to >= 0 && to < n : to >= n && to < n + this.doors.length) this.focus(to);
    }
    else if (input === 'ok') this.go();
    else if (input === 'back') { this.ctx.host.sound('back'); this.ctx.back(); }
  }
}

// ------------------------------------------------------------------------------------------------ a prize is unwrapped

export class PrizeScreen implements Screen {
  readonly el: HTMLElement;
  private won = h('div', 'won');
  private show = h('div', 'show');
  private bar: ActionBar;
  private bits: HTMLElement | null = null;
  private car: CarId | null = null;
  private timer = 0;
  private open = false;
  constructor(private ctx: Ctx) {
    this.bar = new ActionBar(ctx);
    this.el = h('div', 'foc-screen foc-prize', h('div', 'foc-shade left'), h('div', 'curtain'), h('div', 'foc-safe', this.show, this.bar.el), this.won);
  }
  enter(): void {
    if (this.open) return; // only the window has changed
    const { host } = this.ctx, car = host.purse.fresh[0]; clearTimeout(this.timer); this.bits?.remove(); this.bits = null; toggle(this.el, 'open', false);
    this.car = car ?? null; if (!car) { this.ctx.open(host.career.away !== null ? 'career' : 'menu'); return; }
    const id = CUPS.find(c => PRIZE[c] === car), level = wonIn(car), spec = CAR_SPEC[car], inside = host.career.away !== null;
    const [pic, head, line, label] = id ? [trophy(host.purse.cups[id]), CUP_NAME[id], 'You won it! And with it comes \u2026', 'Your new car!']
      : car === CROSS_PRIZE ? [globe(), 'Rallycross World Cup', 'You won it! And with it comes \u2026', 'Your new quad bike!'] as const
      : classOf(car) === 'truck' || motorbike(car) ? [trophy(3), 'Dust Run', 'You did it! And with it comes \u2026', `Your new ${classOf(car)}!`] as const
      : spec.fan ? [...(car === PRIZE_CAR ? [globe(), 'Rally World Cup'] as const : [darkCar(car), SECRET] as const), 'You won it! And with it comes \u2026', 'Your new car!'] as const
      : level ? [trophy(Math.max(host.career.grade(level.rally.id), level === LEVELS[0] ? host.privateer.book.village : 0) as Grade), level.rally.name, 'You won it! And the farmer has something for you \u2026', 'Your new car!'] : [plate(LEVELS[0]!), 'Your career', 'Every champion starts small \u2026', 'Your first car!'];
    this.words = [line, label]; clear(this.won); add(this.won, [pic, h('div', 'foc-h1', head), h('p', '', line)]);
    clear(this.show); add(this.show, [h('div', 'foc-label foc-shadow', label), h('b', '', spec.name), h('p', '', spec.line)]);
    const more = host.purse.fresh.length > 1;
    this.bar.set([...(more ? [{ label: 'Next prize', act: () => { this.open = false; this.enter(); } }] : [{ label: 'Drive it!', act: () => this.ctx.open(inside ? 'career' : 'stages') }, { label: 'Garage', act: () => this.ctx.open('garage') }]), ...(inside ? [] : [{ label: 'Menu', act: () => this.ctx.open('menu') }])]);
    this.ctx.change(x => { x.car = car; }); host.sound('medal');
    const since = performance.now(), look = () => { const waited = performance.now() - since; if (waited > 2300 && (host.standing?.() ?? car) === car || waited > 8000) this.reveal(); else this.timer = window.setTimeout(look, 120); }; look();
  }
  private reveal(): void {
    this.open = true; toggle(this.el, 'open', true); this.ctx.host.purse.unwrapped(this.car!); this.ctx.host.sound('prize');
    this.el.appendChild(this.bits = confetti()); this.ctx.look();
  }
  /** before and after the curtain */
  private words: [string, string] = ['', ''];
  says(): string[] { return this.open ? [this.words[1], CAR_SPEC[this.car!].name, ...pointed(this.el)] : [this.words[0]]; }
  leave(): void { clearTimeout(this.timer); this.open = false; }
  nav(input: NavInput): void {
    if (!this.open) return; // wait for it
    if (this.bar.nav(input)) return;
    if (input === 'back') { this.ctx.host.sound('back'); this.ctx.open(this.ctx.host.career.away !== null ? 'career' : 'menu'); }
  }
}
