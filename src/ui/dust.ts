/** Dust Run: one long journey instead of single roads. Eight stages in a row, the machine of the journey, the table, and what comes next. The rules are in src/shared/dust.ts. */
import { CAR_SPEC, type CarId, type StageSpec } from '../contracts.ts';
import { CLASSES, classOf, dustTimes, goes, placeOf, type DustClass, type DustResults } from '../shared/dust.ts';
import { cupFor } from '../shared/career.ts';
import { factsOf } from '../shared/places.ts';
import { FIRST_TRUCK, PRICE, TRUCK_ROW, type Grade } from '../shared/prizes.ts';
import { ActionBar, Prompts, cycle, pageHead, type Ctx, type Plan, type Screen } from './core.ts';
import { PurseTag, confetti } from './cups.ts';
import { css } from './css.ts';
import { add, clear, h, setText, toggle } from './dom.ts';
import { coins, delta, distance, placeWord, stageTime } from './format.ts';
import { coin, icon, medalDisc, trophy } from './glyphs.ts';
import { dustBadge } from './shields.ts';
import { Shots, ghostOn } from './stages.ts';
import type { NavInput } from './types.ts';

export const DUST_CSS = css`
.foc-dust > .top { position: absolute; left: 0; right: 0; top: 0; height: 400u; background: linear-gradient(180deg, rgba(5,7,8,.82) 0%, rgba(5,7,8,.7) 70%, rgba(5,7,8,0) 100%); }
.foc-dust .foc-way { grid-template-columns: repeat(8, 1fr); grid-auto-rows: 186u; gap: 14u; }
.foc-dust .foc-way .road b { font-size: 48u; } .foc-dust .foc-way .road.next { transform: scale(1.06); }
.foc-dust .foc-way .road.done::after { border-color: rgba(243,240,232,.7); border-width: max(1px, 3u); }
.foc-dust .main { position: absolute; left: 0; top: 330u; width: 960u; }
.foc-dust .name { font: 700 124u/.95 'FOC Cond', sans-serif; letter-spacing: .008em; text-transform: uppercase; white-space: nowrap; margin: 10u 0 0 -4u; }
.foc-dust .main p { font: 400 36u/1.32 'FOC Text', sans-serif; margin: 20u 0 0; max-width: 860u; color: var(--ink); text-shadow: 0 1u 12u rgba(0,0,0,.8); } .foc-dust .main p + p { margin-top: 9u; }
.foc-dust .gold { display: flex; align-items: center; gap: 16u; margin-top: 20u; font: 600 58u/1 'FOC Cond', sans-serif; } .foc-dust .gold .foc-medal { width: 62u; height: 62u; } .foc-dust .gold small { font-size: 32u; color: var(--dim); margin-left: 12u; }
.foc-dust .main .foc-shield { display: block; height: 216u; margin: -16u 0 -8u -6u; filter: drop-shadow(0 9u 27u rgba(0,0,0,.66)); }
.foc-dust .classes { display: flex; gap: 14u; margin-top: 22u; pointer-events: auto; }
.foc-dust .classes button { display: flex; align-items: center; gap: 12u; padding: 12u 24u 9u; border-radius: 8u; background: rgba(8,10,11,.72); color: var(--dim); font: 700 46u/1 'FOC Cond', sans-serif; letter-spacing: .04em; text-transform: uppercase; }
.foc-dust .classes button.on { background: var(--sig); color: #14181a; } .foc-dust .classes button .foc-ico { width: 34u; height: 34u; } .foc-dust .classes button .foc-cup { width: 44u; height: 44u; }
.foc-dust .side { position: absolute; right: 0; top: 330u; width: 640u; padding: 16u 22u 18u; border-radius: 10u; background: rgba(8,10,11,.72); }
.foc-dust .side .foc-trow { height: 52u; } .foc-dust .side .foc-trow .no { width: 50u; color: var(--dim); font: 600 32u/1 'FOC Cond', sans-serif; } .foc-dust .side .foc-trow .d { width: 170u; text-align: right; font: 600 32u/1 'FOC Cond', sans-serif; } .foc-dust .side .foc-trow .t { width: 170u; text-align: right; }
.foc-dust .side .foc-trow.me { background: rgba(255,184,0,.16); } .foc-dust .side .foc-trow.me .k, .foc-dust .side .foc-trow.me .t, .foc-dust .side .foc-trow.me .d, .foc-dust .side .foc-trow.me .no { color: var(--sig); }
.foc-dust .who { position: absolute; right: 0; bottom: 84u; text-align: right; } .foc-dust .who .foc-label { display: inline-block; padding: 9u 14u 8u; border-radius: 5u; background: rgba(8,10,11,.78); color: var(--ink); } .foc-dust .who .car { display: flex; align-items: center; justify-content: flex-end; gap: 10u; font: 700 84u/1 'FOC Cond', sans-serif; margin-top: 12u; }
.foc-dust .who .chev { width: 60u; height: 72u; padding: 14u 8u; color: var(--sig); pointer-events: auto; } .foc-dust .who .chev .foc-ico { width: 44u; height: 44u; } .foc-dust .who .car > .foc-ico { width: 46u; height: 46u; color: var(--dim); } .foc-dust .who .price { display: inline-flex; align-items: center; gap: 10u; margin-left: 14u; font-size: 58u; color: var(--sig); } .foc-dust .who .price .foc-coin { width: 46u; height: 46u; }
.foc-dust .there { display: flex; align-items: center; gap: 34u; margin-top: 8u; } .foc-dust .there .foc-cup { width: 200u; height: 200u; } .foc-dust .there .foc-shield { height: 190u; margin: 0; } .foc-dust.fresh .there .foc-cup { animation: foc-pop .9s cubic-bezier(.3,2.2,.5,1) .2s both; }
.foc.compact .foc-dust .foc-way { grid-auto-rows: 106u; gap: 8u; } .foc.compact .foc-dust .foc-way .road b { font-size: 30u; }
.foc.compact .foc-dust .main { top: 176u; width: 640u; } .foc.compact .foc-dust .name { font-size: 70u; margin-top: 5u; } .foc.compact .foc-dust .main p { font-size: 25u; margin-top: 10u; max-width: 600u; } .foc.compact .foc-dust .gold { font-size: 36u; margin-top: 10u; gap: 10u; } .foc.compact .foc-dust .gold .foc-medal { width: 40u; height: 40u; }
.foc.compact .foc-dust .main .foc-shield { height: 118u; } .foc.compact .foc-dust .classes { margin-top: 12u; gap: 8u; } .foc.compact .foc-dust .classes button { font-size: 30u; padding: 9u 16u 7u; } .foc.compact .foc-dust .there .foc-cup, .foc.compact .foc-dust .there .foc-shield { height: 110u; width: auto; }
.foc.compact .foc-dust .side { top: 176u; width: 440u; padding: 8u 12u; } .foc.compact .foc-dust .side .foc-trow { height: 34u; font-size: 21u; } .foc.compact .foc-dust .side .foc-trow .t, .foc.compact .foc-dust .side .foc-trow .d, .foc.compact .foc-dust .side .foc-trow .no { font-size: 24u; width: 110u; } .foc.compact .foc-dust .side .foc-trow .no { width: 32u; }
.foc.compact .foc-dust .who { bottom: 74u; } .foc.compact .foc-dust .who .car { font-size: 50u; } .foc.compact .foc-dust .who .price { font-size: 38u; } .foc.compact .foc-dust .who .price .foc-coin { width: 30u; height: 30u; }
`;

const NAME: Record<DustClass, string> = { car: 'Cars', bike: 'Bikes', truck: 'Trucks' };
const ONE: Record<DustClass, string> = { car: 'car', bike: 'motorbike', truck: 'truck' };
/** the line under the shield, among the cups */
export const DUST_LINE = 'Dust Run: eight stages, from the snow to the desert. Take a break whenever you like!';
const MEDAL = [null, 'bronze', 'silver', 'gold'] as const;


/** the stage that comes now, or the last one once more, ready to be driven; null: there is no journey */
export function dustPlan({ host }: Ctx, once: 'next' | 'again' = 'next'): Plan | null {
  const { dust } = host, spec = dust[once]; if (!spec || !dust.on) return null;
  return { spec, over: `Dust Run  \u00b7  Stage ${dust.roads.indexOf(spec) + 1} of ${dust.roads.length}`, car: dust.on.car, from: 'dust', go: () => host.startStage(spec, { ghost: ghostOn(), dust: dust.count }) };
}
/** the line under the time, on the page after a stage */
export const dustLine = (r: DustResults): string => (r.over !== null ? r.over ? `You are there! ${placeWord(r.place)} of 8` : 'You are there!' : `Dust Run: ${placeWord(r.place)} of 8`);
/** how many trucks can still be bought */
const forSale = ({ purse }: Pick<Ctx['host'], 'purse'>): number => TRUCK_ROW.filter(id => purse.offers(id)).length, COUNT = ['', 'One', 'Two', 'Three'], FIRST = CAR_SPEC[FIRST_TRUCK].name;
/** the class of trucks has just been opened: the line under the time, in one piece or a phone has no room for it */
export const trucksLine = (host: Pick<Ctx['host'], 'purse'>): string => { const n = forSale(host); return `Trucks are open! ${FIRST} is yours` + (n ? `, ${COUNT[n]!.toLowerCase()} more ${n > 1 ? 'are' : 'is'} in the garage` : ''); };
/** the table: who is where, and how far behind the first */
export function dustTable(r: Pick<DustResults, 'rows'>): HTMLElement[] {
  const first = r.rows[0]!.time; return r.rows.map((q, i) => h('div', 'foc-trow' + (q.who < 0 ? ' me' : ''), h('span', 'no', String(i + 1)), h('span', 'k', q.name), h('span', i ? 'd' : 't', i ? delta(q.time - first) : stageTime(q.time))));
}
/** somebody has just arrived, and has not seen the trophy yet */
let fresh = false;
export const arrive = (): void => { fresh = true; };

export class DustScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts; private bar: ActionBar; private purse: PurseTag;
  private main = h('div', 'main rise'); private who = h('div', 'who rise'); private side = h('div', 'side rise');
  private tiles: { road: StageSpec; el: HTMLElement }[];
  /** the class that is being looked at, as long as no journey is under way */ private class: DustClass = 'car';
  /** what stood in the garage last, by class */ private last: Partial<Record<DustClass, CarId>> = {};
  /** "Give up?" has been asked */ private asked = false; private shopping = false; private bits: HTMLElement | null = null;
  constructor(private ctx: Ctx) {
    this.prompts = new Prompts(ctx); this.bar = new ActionBar(ctx); this.purse = new PurseTag(ctx);
    this.tiles = ctx.host.dust.roads.map((road, i) => { const el = h('div', 'road', h('b', '', String(i + 1))); Shots.url(road.id).then(url => { el.style.backgroundImage = `url(${url})`; }, () => { /* dark, then */ }); return { road, el }; });
    const way = h('div', 'foc-way rise', ...this.tiles.map(t => t.el)); [way, this.main, this.side, this.who, this.bar.el].forEach((el, i) => el.style.setProperty('--i', String(i + 1)));
    this.el = h('div', 'foc-screen foc-page foc-rwc foc-dust', h('div', 'foc-shade left'), h('div', 'top'), h('div', 'foc-safe', pageHead('Cups / Dust Run', this.purse.el), way, this.main, this.side, this.who, this.bar.el, this.prompts.el));
  }
  /** the player's own machines of the class, and the trucks that can be bought by now */
  private machines(): CarId[] { const { purse } = this.ctx.host; return this.ctx.cars().filter(id => goes(id) && classOf(id) === this.class && (this.mine(id) || purse.offers(id))); }
  private mine(id: CarId): boolean { return this.ctx.host.purse.has(`car:${id}`); }
  /** what the truck on show still costs; 0: it is the player's, or nobody can choose just now */
  private price(): number { const { car } = this.ctx.settings(), { purse, dust } = this.ctx.host; return !dust.on && this.class === 'truck' && purse.offers(car) ? PRICE.get(`car:${car}`)! : 0; }
  enter(): void {
    const { dust } = this.ctx.host, isNew = fresh && dust.over; dust.enter(); fresh = this.asked = false; this.purse.update(); this.bits?.remove(); this.bits = null; toggle(this.el, 'fresh', isNew);
    if (isNew) { this.ctx.host.sound('record'); if (dust.on && cupFor(placeOf(dust.rows()))) this.bits = this.el.appendChild(confetti(110)); }
    if (!dust.on) { const { car } = this.ctx.settings(); this.class = goes(car) ? classOf(car) : 'car'; this.choose(); } this.draw();
  }
  /** `shopping`: off to the garage with a truck that only has its price yet. Everywhere else one arrives with a machine of one's own */
  leave(): void { this.bits?.remove(); const { car } = this.ctx.settings(); if (!this.shopping && !this.mine(car)) this.ctx.change(x => { x.car = this.machines().find(id => this.mine(id)) ?? 'vesper'; }); this.shopping = false; }
  /** a machine of the class into the garage, if another one stands there */
  private choose(): void { const list = this.machines(), { car, taken } = this.ctx.settings(), want = [this.last[this.class], this.class === 'car' ? taken.rally : undefined].find(id => id && list.includes(id) && this.mine(id)) ?? list.find(id => this.mine(id)); if (want && !list.includes(car)) this.ctx.change(x => { x.car = want; }); }
  private draw(): void {
    const { ctx } = this, { host } = ctx, { dust } = host, { on, next, again, over, roads } = dust, c = on ? classOf(on.car) : this.class, p = (text: string) => { const el = h('p'); setText(el, text); return el; };
    for (const [i, { road, el }] of this.tiles.entries()) { const grade = dust.marks[c][i] as Grade; toggle(el, 'done', !!on && i < on.runs.length || !on && !!grade); toggle(el, 'next', road === next); el.querySelector('.foc-medal')?.remove(); if (grade) el.appendChild(medalDisc(MEDAL[grade]!) as unknown as Node); }
    const price = this.price(); clear(this.main); clear(this.who); clear(this.side); toggle(this.el, 'opening', !on); this.side.style.display = on?.runs.length ? '' : 'none';
    const drive = (once: 'next' | 'again') => () => { const plan = dustPlan(ctx, once); if (plan) ctx.ready(plan); }, retry = again && { label: `Stage ${roads.indexOf(again) + 1} again`, act: drive('again') }, stop = { label: over ? 'Done' : 'Give up', act: () => { if (over) { dust.giveUp(); this.enter(); } else { this.asked = true; this.draw(); } } };
    if (on && this.asked) {
      add(this.main, [h('div', 'foc-label sig', 'Dust Run'), h('div', 'name foc-shadow', 'Give up?'), p('Then this journey is over. Your medals stay.')]);
      this.bar.set([{ label: 'No, carry on', act: () => { this.asked = false; this.draw(); } }, { label: 'Yes, give up', act: () => { dust.giveUp(); this.enter(); } }]);
    } else if (on && next) {
      const best = dustTimes(next.id, on.car, ctx.settings().real), rows = dust.rows(), i = roads.indexOf(next); add(this.main, [h('div', 'foc-label sig', `Stage ${i + 1} of ${roads.length}  \u00b7  ${distance(next.length, ctx.settings().units)}`), h('div', 'name foc-shadow', next.name),
        best && h('div', 'gold', medalDisc('gold') as unknown as Node, stageTime(best.gold)), p(factsOf(next.place)?.line ?? ''), i ? null : p('You can take a break after every stage.')]);
      if (on.runs.length) add(this.side, dustTable({ rows })); this.bar.set([{ label: 'Drive', act: drive('next') }, ...(retry ? [retry] : []), stop]);
    } else if (on) {
      const rows = dust.rows(), place = placeOf(rows), cup = cupFor(place), whole = on.runs.reduce((sum, r) => sum + r.time, 0); add(this.main, [h('div', 'foc-label sig', 'Dust Run'), h('div', 'name foc-shadow', 'You are there!'), h('div', 'there', cup ? trophy(cup) : null, dustBadge(c)),
        p(`${placeWord(place)} of 8, in ${stageTime(whole)}. ${cup === 3 ? 'Nobody was quicker!' : cup ? 'What a drive!' : 'The first three get a trophy. Try again!'}`)]);
      add(this.side, dustTable({ rows })); this.bar.set([{ label: 'A new journey', act: () => { dust.giveUp(); this.enter(); } }, ...(retry ? [retry] : []), { label: 'Cups', act: () => ctx.open('cups') }]);
    } else {
      const open = dust.opens(c), arrived = dust.arrived[c], more = c === 'truck' ? forSale(host) : 0, tabs = CLASSES.map(q => { const el = h('button', q === c ? 'on' : '', dust.opens(q) ? null : icon('lock'), dust.best[q] ? trophy(dust.best[q]) : null, NAME[q]); el.type = 'button'; el.addEventListener('click', () => this.turn(q)); return el; });
      add(this.main, [dustBadge(c), h('div', 'classes', ...tabs), ...(price ? [p(`This truck costs ${coins(price)}. You can buy it in the garage.`)] : open ? more ? [p(more === 3 ? `The trucks are open, and ${FIRST} is yours!` : arrived ? 'Once more, from the snow to the desert?' : 'Eight stages, one truck, seven others.'), p(`${COUNT[more]} more ${more > 1 ? 'trucks wait' : 'truck waits'} in the garage.`)]
        : [p(arrived ? 'Once more, from the snow to the desert? The others are waiting.' : `Eight stages, one ${ONE[c]}, seven others. The first three get a trophy, and whoever gets there gets a sticker!`)]
        : [p('Win a medal on all eight stages, all with bikes or all with cars. Then you get a truck!')])]);
      this.bar.set(price ? [{ label: 'To the garage', act: () => { this.shopping = true; ctx.open('garage', true); } }] : open && this.machines().length ? [{ label: 'Start', act: () => { if (dust.begin(ctx.settings().car)) this.enter(); } }] : [{ label: 'Back', act: () => ctx.open('cups') }]);
    }
    if (on ? !on.runs.length : dust.opens(c)) { // the table stands where the name would be
      const several = !on && this.machines().length > 1, none = !on && !this.machines().length, chev = (way: 'left' | 'right') => { const b = h('button', 'chev', icon(way)); b.type = 'button'; b.addEventListener('click', () => this.swap(way === 'left' ? -1 : 1)); return b; };
      add(this.who, [h('div', 'foc-label foc-shadow', on ? 'On this journey' : `One ${ONE[c]} for the whole journey`), h('div', 'car foc-shadow', several && chev('left'), on || price ? icon('lock') : null, none ? `No ${ONE[c]} yet` : CAR_SPEC[on?.car ?? ctx.settings().car].name, price ? h('span', 'price', coin(), String(price)) : null, several && chev('right'))]);
    }
    this.refresh();
  }
  private swap(way: -1 | 1): void { const now = this.ctx.settings().car, next = cycle(this.machines(), now, way); if (!next || next === now) return; this.ctx.host.sound('move'); this.ctx.change(x => { x.car = next; }); this.draw(); }
  private turn(to: DustClass): void { if (to === this.class) return; const { car } = this.ctx.settings(); if (goes(car)) this.last[classOf(car)] = car; this.class = to; this.ctx.host.sound('move'); this.choose(); this.draw(); }
  refresh(): void { const { on } = this.ctx.host.dust; this.prompts.set(on ? [{ nav: 'ok', label: 'Choose' }, { nav: 'left', label: 'Move' }, { nav: 'back', label: 'Back' }] : [{ nav: 'ok', label: this.price() ? 'Garage' : 'Start' }, { nav: 'left', label: 'Other one' }, { nav: 'up', label: 'Cars, bikes, trucks' }, { nav: 'back', label: 'Back' }]); }
  nav(input: NavInput): void {
    const free = !this.ctx.host.dust.on;
    if (free && (input === 'left' || input === 'right')) this.swap(input === 'left' ? -1 : 1); else if (free && (input === 'up' || input === 'down' || input === 'tabL' || input === 'tabR')) this.turn(CLASSES[(CLASSES.indexOf(this.class) + (input === 'up' || input === 'tabL' ? 2 : 1)) % 3]!);
    else if (this.bar.nav(input)) return;
    else if (input === 'back') { this.ctx.host.sound('back'); if (this.asked) { this.asked = false; this.draw(); } else this.ctx.open('cups'); }
  }
}
