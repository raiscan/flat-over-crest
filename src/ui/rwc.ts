/** The RWC and the RXWC: every road or every circuit of the game in a row, the car of the season, and what comes next. The rules are in src/shared/rwc.ts. */

import { CAR_SPEC, type CarId, type StageSpec } from '../contracts.ts';
import { factsOf } from '../shared/places.ts';
import { CROSS_PRIZE, RWC, RXWC, tooSlow, type Championship, type RwcResults, ready } from '../shared/rwc.ts';
import { ActionBar, Prompts, cycle, pageHead, type Ctx, type Plan, type Screen } from './core.ts';
import { PurseTag, confetti } from './cups.ts';
import { css } from './css.ts';
import { add, clear, h, setText, toggle } from './dom.ts';
import { stageTime, whereabouts } from './format.ts';
import { globe, icon, medalDisc } from './glyphs.ts';
import { Shots, ghostOn } from './stages.ts';
import { shield, type Series } from './shields.ts';
import type { NavInput } from './types.ts';

export const RWC_CSS = css`
.foc-rwc > .top { position: absolute; left: 0; right: 0; top: 0; height: 420u; background: linear-gradient(180deg, rgba(5,7,8,.82) 0%, rgba(5,7,8,.7) 70%, rgba(5,7,8,0) 100%); }
.foc-way { position: absolute; left: 0; right: 0; top: 84u; display: grid; grid-template-columns: repeat(var(--n), 1fr) 2.2fr; grid-auto-rows: 100u; gap: 10u; }
.foc-way .road { position: relative; border-radius: 8u; background: #15191c center / cover no-repeat; }
.foc-way .road::before { content: ''; position: absolute; inset: 0; border-radius: 8u; background: rgba(10,13,15,.62); backdrop-filter: grayscale(1); }
.foc-way .road::after { content: ''; position: absolute; inset: 0; border-radius: 8u; border: max(1px, 2u) solid rgba(243,240,232,.22); }
.foc-way .road b { position: absolute; left: 9u; bottom: 5u; font: 700 34u/1 'FOC Cond', sans-serif; color: var(--ink); opacity: .75; text-shadow: 0 1u 6u #000; }
.foc-way .road .foc-medal { position: absolute; right: -7u; top: -9u; width: 46u; height: 46u; filter: drop-shadow(0 2u 6u rgba(0,0,0,.6)); }
.foc-way .road.done::before { background: none; backdrop-filter: none; } .foc-way .road.done::after { border: max(2px, 5u) solid var(--gold); } .foc-way .road.done b { opacity: 1; }
.foc-way .road.next { transform: scale(1.12); z-index: 2; box-shadow: 0 6u 26u rgba(0,0,0,.6); } .foc-way .road.next::before { background: none; backdrop-filter: none; } .foc-way .road.next::after { border: max(3px, 6u) solid var(--sig); }
.foc-way .road.next b { left: 0; bottom: 0; padding: 5u 12u 4u; border-radius: 0 8u 0 8u; background: var(--sig); color: #14181a; opacity: 1; text-shadow: none; }
.foc-way .road.lap { grid-column: calc(var(--n) + 1); grid-row: 1 / span 2; } .foc-way .road.lap b { font-size: 60u; } .foc-way .road.lap.next { transform: scale(1.05); }
.foc-way.few { grid-template-columns: repeat(var(--n), 1fr); grid-auto-rows: 210u; gap: 18u; } .foc.compact .foc-way.few { grid-auto-rows: 138u; gap: 9u; } .foc-way.few .road b { font-size: 60u; } .foc-way.few .road.next { transform: scale(1.04); }
.foc-rwc .main { position: absolute; left: 0; top: 372u; width: 1060u; }
.foc-rwc .name { font: 700 150u/.95 'FOC Cond', sans-serif; letter-spacing: .008em; text-transform: uppercase; white-space: nowrap; margin: 12u 0 0 -5u; }
.foc-rwc .main p + p { margin-top: 9u; }
.foc-rwc .main .foc-shield { display: block; height: 240u; margin: -21u 0 -12u -6u; filter: drop-shadow(0 9u 27u rgba(0,0,0,.66)); }
.foc-rwc.opening > .foc-shield { display: none; } .foc-rwc > .foc-shield { position: absolute; right: 446u; top: 362u; height: 204u; filter: drop-shadow(0 9u 27u rgba(0,0,0,.66)); }
.foc-rwc .name.long { font-size: 128u; }
.foc-rwc .gold { display: flex; align-items: center; gap: 16u; margin-top: 20u; font: 600 58u/1 'FOC Cond', sans-serif; } .foc-rwc .gold .foc-medal { width: 62u; height: 62u; } .foc-rwc .gold small { font-size: 32u; color: var(--dim); margin-left: 20u; }
.foc-rwc .main p { font: 400 36u/1.32 'FOC Text', sans-serif; margin: 22u 0 0; max-width: 800u; color: var(--ink); text-shadow: 0 1u 12u rgba(0,0,0,.8); } .foc-rwc .main p.slow { color: var(--sig); }
.foc-rwc .who { position: absolute; right: 0; bottom: 84u; text-align: right; } .foc-rwc .who .foc-label { display: inline-block; padding: 9u 14u 8u; border-radius: 5u; background: rgba(8,10,11,.78); color: var(--ink); } .foc-rwc .who .car { display: flex; align-items: center; justify-content: flex-end; gap: 10u; font: 700 92u/1 'FOC Cond', sans-serif; text-transform: uppercase; margin-top: 8u; }
.foc-rwc .who .chev { width: 60u; height: 72u; padding: 14u 8u; color: var(--sig); pointer-events: auto; } .foc-rwc .who .chev .foc-ico { width: 44u; height: 44u; } .foc-rwc .who .car > .foc-ico { width: 46u; height: 46u; color: var(--dim); }
.foc-rwc .cup { position: absolute; right: 60u; top: 330u; width: 300u; text-align: center; font: 700 44u/1 'FOC Cond', sans-serif; } .foc-rwc .cup .foc-cup { width: 300u; height: 300u; filter: drop-shadow(0 0 60u rgba(255,201,60,.35)); } .foc-rwc.fresh .cup .foc-cup { animation: foc-pop .9s cubic-bezier(.3,2.2,.5,1) .2s both; }
.foc.compact .foc-way { top: 46u; grid-auto-rows: 66u; gap: 7u; } .foc.compact .foc-way .road b { font-size: 24u; left: 6u; bottom: 4u; } .foc.compact .foc-way .road.next b { left: 0; bottom: 0; padding: 3u 8u; } .foc.compact .foc-way .road.lap b { font-size: 40u; } .foc.compact .foc-way .road .foc-medal { width: 32u; height: 32u; }
.foc.compact .foc-rwc .main { top: 214u; width: 760u; } .foc.compact .foc-rwc .name, .foc.compact .foc-rwc .name.long { font-size: 84u; margin-top: 6u; } .foc.compact .foc-rwc .gold { font-size: 36u; margin-top: 10u; gap: 10u; } .foc.compact .foc-rwc .gold .foc-medal { width: 40u; height: 40u; } .foc.compact .foc-rwc .gold small { font-size: 24u; } .foc.compact .foc-rwc .main p { font-size: 25u; margin-top: 10u; max-width: 590u; } .foc.compact .foc-rwc .foc-actions { bottom: 58u; }
.foc.compact .foc-rwc .who { bottom: 74u; } .foc.compact .foc-rwc .who .car { font-size: 54u; } .foc.compact .foc-rwc .cup { top: 196u; right: 20u; width: 170u; font-size: 28u; } .foc.compact .foc-rwc .cup .foc-cup { width: 170u; height: 170u; }
.foc.compact .foc-rwc .main p + p { margin-top: 2u; } .foc.compact .foc-rwc .main .foc-shield { height: 122u; margin: -16u 0 -10u -4u; } .foc.compact .foc-rwc > .foc-shield { display: none; }
`;

/** what is said differently in the two */
const WORDS: Record<Series, { cup: Championship; name: string; short: string; one: string; many: string; goal: string; hint: string; /** what else it opens */ door: string }> = {
  rwc: { cup: RWC, name: 'Rally World Cup', short: 'RWC', one: 'road', many: 'roads', goal: 'with one car, and gold on every one!', hint: 'Gold, and the next road is yours. If not, just try again!', door: 'After that, your rallycross cars may drive the rallies too.' },
  rxwc: { cup: RXWC, name: 'Rallycross World Cup', short: 'RXWC', one: 'circuit', many: 'circuits', goal: 'with one car, and win every final!', hint: 'Win the final, and the next circuit is yours. If not, just try again!', door: 'After that, your rally cars may race here too.' },
};
/** the line under a shield, among the cups */
export const seriesLine = (q: Series): string => (q === 'rwc' ? 'The Rally World Cup: every road, one car, and gold on all of them.' : 'The Rallycross World Cup: every circuit, one car, and first place on all of them.');

/** the next road of the season, ready to be driven; null: there is no season */
export function rwcPlan({ host }: Ctx, q: Series = 'rwc'): Plan | null {
  const view = host[q], spec = view.next, { short, one } = WORDS[q]; if (!spec || !view.on) return null;
  return { spec, over: `${short}  \u00b7  ${one === 'road' ? 'Road' : 'Circuit'} ${view.roads.indexOf(spec) + 1} of ${view.roads.length}`, car: view.on.car, from: q, go: () => host.startStage(spec, q === 'rwc' ? { ghost: ghostOn(), rwc: view.count } : { ghost: false, cross: { heat: true, grid: 5 }, rxwc: view.count }) };
}
/** the line under the time, on the page after a road */
export const rwcLine = (r: RwcResults): string => (!r.gold ? `RWC: gold was ${r.short < 0.095 ? 'a blink' : r.short.toFixed(1) + ' s'} away. Try again!` : r.next ? `RWC: gold! ${r.of - r.road} ${r.of - r.road === 1 ? 'road' : 'roads'} to go` : 'RWC: gold on every road!');
export const rxwcLine = (r: RwcResults): string => (!r.gold ? 'RXWC: only the winner goes on. Try again!' : r.next ? `RXWC: won! ${r.of - r.road} ${r.of - r.road === 1 ? 'circuit' : 'circuits'} to go` : 'RXWC: every final won!');
/** the season has just been won, and nobody has seen the trophy yet */
let fresh: Series | null = null;
export const unveil = (q: Series = 'rwc'): void => { fresh = q; };

export class RwcScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts; private bar: ActionBar; private purse: PurseTag;
  private main = h('div', 'main rise'); private who = h('div', 'who rise'); private cup = h('div', 'cup rise');
  private tiles: { road: StageSpec; el: HTMLElement }[];
  /** "Give up?" has been asked */ private asked = false; private bits: HTMLElement | null = null;
  constructor(private ctx: Ctx, private series: Series = 'rwc') {
    this.prompts = new Prompts(ctx); this.bar = new ActionBar(ctx); this.purse = new PurseTag(ctx); const { roads } = ctx.host[series], few = roads.length < 9, laps = roads.filter(r => factsOf(r.place)?.lap).length;
    this.tiles = roads.map((road, i) => { const el = h('div', 'road' + (i >= roads.length - laps ? ' lap' : ''), h('b', '', String(i + 1))); Shots.url(road.id).then(url => { el.style.backgroundImage = `url(${url})`; }, () => { /* dark, then */ }); return { road, el }; });
    const way = h('div', 'foc-way rise' + (few ? ' few' : ''), ...this.tiles.map(t => t.el)); way.style.setProperty('--n', String(few ? Math.max(4, roads.length) : Math.ceil((roads.length - laps) / 2))); [way, this.main, this.cup, this.who, this.bar.el].forEach((el, i) => el.style.setProperty('--i', String(i + 1)));
    this.el = h('div', 'foc-screen foc-page foc-rwc', h('div', 'foc-shade left'), h('div', 'top'), h('div', 'foc-safe', pageHead(`Cups / ${WORDS[series].short}`, this.purse.el), way, this.main, this.cup, this.who, this.bar.el, this.prompts.el), shield(series));
  }
  /** the player's own cars, all but those that may not enter */
  private cars(): CarId[] { const { purse } = this.ctx.host; return this.ctx.cars().filter(id => WORDS[this.series].cup.may(id, !!this.ctx.host[this.series].won) && !CAR_SPEC[id].soon && purse.has(`car:${id}`)); }
  enter(): void {
    const rwc = this.ctx.host[this.series], isNew = fresh === this.series; rwc.enter(); this.asked = false; this.purse.update(); this.bits?.remove(); this.bits = null; toggle(this.el, 'fresh', isNew);
    if (isNew) { this.bits = this.el.appendChild(confetti(110)); this.ctx.host.sound('record'); fresh = null; }
    const cars = this.cars(); if (!rwc.on && !cars.includes(this.ctx.settings().car)) this.ctx.change(x => { x.car = cars[0] ?? 'vesper'; });
    this.draw();
  }
  leave(): void { this.bits?.remove(); }
  private draw(): void {
    const { ctx } = this, { host } = ctx, rwc = host[this.series], word = WORDS[this.series], rally = this.series === 'rwc', { on, next, won, last, roads } = rwc, all = roads.length, name = (id: CarId) => CAR_SPEC[id].name;
    for (const { road, el } of this.tiles) { const done = !!on?.times[road.id] || !on && !!won; toggle(el, 'done', done); toggle(el, 'next', road === next); el.querySelector('.foc-medal')?.remove(); if (done) el.appendChild(medalDisc('gold') as unknown as Node); }
    toggle(this.el, 'opening', !on && !won); clear(this.main); clear(this.who); clear(this.cup); if (won) add(this.cup, [globe(), won > 1 ? `\u00d7 ${won}` : null]);
    const p = (text: string, cls = '') => { const el = h('p', cls); setText(el, text); return el; }, i = next ? roads.indexOf(next) : 0;
    if (next && on && this.asked) {
      const golds = Object.keys(on.times).length; add(this.main, [h('div', 'foc-label sig', word.short), h('div', 'name foc-shadow', 'Give up?'), p(golds ? `Then this season is over, and its ${rally ? golds === 1 ? 'gold road counts' : golds + ' gold roads count' : golds === 1 ? 'win counts' : golds + ' wins count'} no more. Your medals and best times stay.` : 'Then this season is over.')]);
      this.bar.set([{ label: 'No, carry on', act: () => { this.asked = false; this.draw(); } }, { label: 'Yes, give up', act: () => { rwc.giveUp(); this.enter(); } }]);
    } else if (next && on) {
      const best = host.record(next.id)?.best ?? NaN, gold = h('div', 'gold'); add(this.main, [h('div', 'foc-label sig', `${rally ? 'Road' : 'Circuit'} ${i + 1} of ${all}  \u00b7  ${whereabouts(next)}`), h('div', 'name foc-shadow', next.name), gold, p(word.hint)]);
      if (rally) host.preview(next).then(q => { if (rwc.next === next && !gold.firstChild) add(gold, [medalDisc('gold') as unknown as Node, stageTime(q.medals.gold), best === best ? h('small', '', `Your best: ${stageTime(best)}`) : null]); }, () => { /* the page works without */ });
      this.bar.set([{ label: 'Drive', act: () => { const plan = rwcPlan(ctx, this.series); if (plan) ctx.ready(plan); } }, { label: 'Give up', act: () => { this.asked = true; this.draw(); } }]);
    } else {
      const car = ctx.settings().car, slow = rally ? tooSlow(car, ctx.settings().real) : 0, { prize: won_ } = word.cup, { name: prize, soon } = won_ ? CAR_SPEC[won_] : { name: '', soon: true };
      add(this.main, [won ? null : shield(this.series), won ? h('div', 'foc-label sig', word.name) : null, won ? h('div', 'name foc-shadow long', `You won the ${word.short}!`) : null,
        p(won && last ? `All ${all} ${word.many} in ${stageTime(last.time)}, with the ${name(last.car)}. Can you do it with another car?` : `All ${all} ${word.many} ${word.goal}`),
        p(slow ? `The ${name(car)} is too slow for gold on ${slow === all ? 'every road' : slow === 1 ? 'one road' : `${slow} roads`}. Take a quicker car!` : won ? soon ? 'Your prize is still being built. You will get it!' : '' : `The prize: a big trophy and ${soon ? 'a secret car' : won_ === CROSS_PRIZE ? 'a quad bike with six wheels' : `the ${prize}`}!`, slow ? 'slow' : ''), !won && !slow && ready() ? p(word.door) : null]);
      this.bar.set([{ label: won ? 'A new season' : 'Start', act: () => { if (rwc.begin(ctx.settings().car)) this.enter(); } }]);
    }
    const several = !on && this.cars().length > 1, chev = (way: 'left' | 'right') => { const b = h('button', 'chev', icon(way)); b.type = 'button'; b.addEventListener('click', () => this.swap(way === 'left' ? -1 : 1)); return b; };
    add(this.who, [h('div', 'foc-label foc-shadow', on ? 'Your car for this season' : `One car for all ${all} ${word.many}`), h('div', 'car foc-shadow', several && chev('left'), on ? icon('lock') : null, name(on?.car ?? ctx.settings().car), several && chev('right'))]); this.refresh();
  }
  private swap(way: -1 | 1): void { const now = this.ctx.settings().car, next = cycle(this.cars(), now, way); if (next === now) return; this.ctx.host.sound('move'); this.ctx.change(x => { x.car = next; }); this.draw(); }
  refresh(): void { const { on } = this.ctx.host[this.series]; this.prompts.set([{ nav: 'ok', label: on ? 'Choose' : 'Start' }, { nav: 'left', label: on ? 'Move' : 'Other car' }, { nav: 'back', label: 'Back' }]); }
  nav(input: NavInput): void {
    const free = !this.ctx.host[this.series].on;
    if (free && (input === 'left' || input === 'tabL')) this.swap(-1); else if (free && (input === 'right' || input === 'tabR')) this.swap(1);
    else if (this.bar.nav(input)) return;
    else if (input === 'back') { this.ctx.host.sound('back'); if (this.asked) { this.asked = false; this.draw(); } else this.ctx.open('cups'); }
  }
}
