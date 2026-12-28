/** The career for grown-ups: a map, two handfuls of pages, and a few that have the screen to themselves: the start line, the service park, the mantelpiece, and the one where all of it begins again. */
import { table } from '../../gfx/atlas/visit.ts';
import { card, type Motor } from '../../shared/privateer/motor.ts';
import { Prompts, keyGlyph, pageHead, type Ctx, type Screen } from '../core.ts';
import { css } from '../css.ts';
import { h, toggle } from '../dom.ts';
import type { NavInput } from '../types.ts';
import { CROSSBAR_CSS } from '../crossbar.ts';
import { CABINET_CSS, CabinetPage } from './cups.ts';
import { DEALER_CSS, DealerPage } from './dealer.ts';
import { CalendarPage } from './calendar.ts';
import { BankPage, EventsPage } from './events.ts';
import { pounds, type Page, type Shell, type Tab } from './kit.ts';
import { PROGRAMME_CSS } from './programme.ts';
import { LinePage } from './line.ts';
import { MAP_CSS, MapPage } from './map.ts';
import { OverPage } from './over.ts';
import { ShelfPage } from './shelf.ts';
import { PaperPage } from './paper.ts';
import { ServicePage } from './service.ts';
import { TUNER_CSS, TunerPage } from './tuner.ts';
import { GaragePage, SetupPage } from './workshop.ts';
export { PrivateerResultsScreen } from './result.ts';

type Door = Exclude<Tab, 'line' | 'service' | 'over' | 'shelf' | 'desk'>;
const TABS = { map: 'Map', garage: 'Garage', tuner: 'Tuning', setup: 'Set-up', dealer: 'Dealers', paper: 'Paper', calendar: 'Calendar', events: 'Licences', cups: 'Cups', bank: 'Bank' } as const;
const SIGNS = { ...TABS, jobs: 'Service' };
type Hand = 'tabL' | 'tabR';
/** A shoulder, then a direction or OK. The thumb can go straight there even before the signpost appears. */
const WAYS = {
  tabL: { up: 'tuner', left: 'dealer', ok: 'garage', right: 'jobs', down: 'setup' },
  tabR: { up: 'events', left: 'paper', ok: 'calendar', right: 'cups', down: 'bank' },
} satisfies Record<Hand, Partial<Record<NavInput, keyof typeof SIGNS>>>;
const names = Object.keys(TABS) as Door[];

export class PrivateerScreen implements Screen {
  readonly el: HTMLElement; private tab: Tab = 'map'; private made: Partial<Record<Tab, Page>> = {}; private holder = h('div', 'pv-holder'); private bar = h('div', 'foc-tabs pv-tabs rise'); private tabs: HTMLElement[]; private prompts: Prompts; private money = h('div', 'pv-money'); private week = h('b', ''); /** somebody stands at the start line, and has only gone back to the garage for a moment */ private waits = false;
  private sh: Shell;
  private hand: Hand | null = null;
  private sign = h('div', 'pv-sign');
  constructor(private ctx: Ctx) {
    this.sh = { ctx, book: ctx.host.privateer.book, go: (tab, row) => this.show(tab, row), line: (kind, id) => { const page = (this.made.line ??= this.make('line')) as LinePage, on = page.on = { kind, id }; ctx.host.ahead?.(this.sh.book.roads(on)[0]!); this.show('line', 'go'); }, /* its files set off while one still looks at the car */ changed: () => this.changed(), show: (m: Motor | null) => ctx.host.privateer.show(m), renew: () => { this.sh.book.begin(); this.made = {}; this.show('map'); ctx.toast('Behind the flour: another biscuit tin'); } };
    this.tabs = names.map(tab => { const name = TABS[tab]; const b = h('button', 'foc-tab', name); b.type = 'button'; b.addEventListener('click', () => { ctx.host.sound('move'); this.show(tab); }); this.bar.appendChild(b); return b; });
    this.prompts = new Prompts(ctx); const head = pageHead('Privateer / ', this.money); head.querySelector('.where')!.lastChild!.replaceWith(this.week);
    this.el = h('div', 'foc-screen foc-priv', h('div', 'foc-shade wide'), h('div', 'foc-safe', head, this.bar, this.holder, this.sign, this.prompts.el));
  }
  private make(tab: Tab): Page { const { sh } = this; switch (tab) { case 'desk': case 'map': return new MapPage(sh); case 'dealer': return new DealerPage(sh); case 'tuner': return new TunerPage(sh); case 'cups': return new CabinetPage(sh); case 'paper': return new PaperPage(sh); case 'garage': return new GaragePage(sh); case 'setup': return new SetupPage(sh); case 'calendar': return new CalendarPage(sh); case 'events': return new EventsPage(sh); case 'bank': return new BankPage(sh); case 'line': return new LinePage(sh); case 'service': return new ServicePage(sh); case 'over': return new OverPage(sh); case 'shelf': return new ShelfPage(sh); } }
  /** no other page beside it */ private get alone(): boolean { return this.tab === 'line' || this.tab === 'service' || this.tab === 'over' || this.tab === 'shelf'; }
  private get page(): Page { return this.made[this.tab] ??= this.make(this.tab); }
  private show(tab: Tab, row?: string): void {
    if (tab === 'desk') tab = 'map'; // old ways home
    this.hand = null; this.sign.replaceChildren();
    const old = this.made[this.tab]; if (old instanceof PaperPage) old.leave(); this.tab = tab; this.waits = tab === 'line' || (this.waits && (tab === 'garage' || tab === 'tuner' || tab === 'setup')); const page = this.page; table.page = page instanceof MapPage ? page : undefined; this.holder.replaceChildren(page.el); this.el.dataset.tab = tab; toggle(this.el, 'alone', this.alone); this.tabs.forEach((b, i) => toggle(b, 'on', names[i] === tab));
    if (tab !== 'dealer' && (tab !== 'paper' || old instanceof DealerPage)) this.sh.show(null); page.enter(row); this.changed();
  }
  private changed(): void {
    const { book } = this.sh; this.money.textContent = pounds(book.money); this.week.textContent = `Week ${book.week}`; if (!this.made[this.tab]) return;
    if (this.hand) {
      const ways = WAYS[this.hand];
      this.sign.replaceChildren(...(Object.keys(ways) as (keyof typeof ways)[]).map(key => {
        const b = h('button', key, keyGlyph(this.ctx, key), h('span', '', SIGNS[ways[key]]));
        b.type = 'button'; b.addEventListener('click', () => this.nav(key)); return b;
      }));
      this.prompts.set([{ nav: 'back', label: 'Back' }]); return;
    }
    this.sign.replaceChildren();
    const p = this.page.prompts();
    if (!this.alone && !this.page.deep) p.push({ nav: 'tabL', label: 'Car' }, { nav: 'tabR', label: 'Club' });
    if (!p.some(x => x.nav === 'back')) p.push({ nav: 'back', label: this.tab === 'map' ? 'Menu' : this.tab === 'line' ? 'Calendar' : this.tab === 'shelf' ? 'Cups' : this.waits ? 'Start line' : 'Map' });
    this.prompts.set(p);
  }
  enter(): void { const e = this.sh.book.event, dealer = this.made.dealer; this.show(e?.service ? 'service' : dealer instanceof DealerPage && dealer.out ? 'dealer' : 'map', 'next'); }
  leave(): void { table.page = undefined; const p = this.made.paper; if (p instanceof PaperPage) p.leave(); }
  refresh(): void { this.changed(); }
  /** nothing here is for somebody who is still learning to read, and half a sentence would be odd */ says(): string[] { return []; }
  nav(input: NavInput): void {
    const { ctx } = this;
    if ((input === 'tabL' || input === 'tabR') && !this.alone) {
      if (!this.hand && this.page.nav(input)) return;
      this.hand = input === this.hand ? null : input; ctx.host.sound('move'); this.changed(); return;
    }
    if (this.hand) {
      const go = WAYS[this.hand][input as keyof typeof WAYS.tabL];
      if (go) {
        ctx.host.sound('select');
        if (go === 'jobs') { const m = this.sh.book.motor; this.show('garage', m ? card(m)[0] ?? 'ramp' : undefined); }
        else this.show(go);
      }
      else if (input === 'back' || input === 'start') { this.hand = null; ctx.host.sound('back'); this.changed(); }
      return;
    }
    if (this.page.nav(input)) return;
    if (input === 'back' || input === 'start') {
      ctx.host.sound('back');
      if (this.tab === 'map') ctx.open('race');
      else this.show(this.tab === 'line' ? 'calendar' : this.tab === 'shelf' ? 'cups' : this.waits ? 'line' : 'map');
    }
  }
}

export const PRIVATEER_CSS = css`
.foc-priv { --paper: #ece5d3; --print: #1f1c18; --pencil: #c1281e; }
.foc-priv:not([data-tab=bank], [data-tab=shelf], [data-tab=over]) > .foc-shade { --top: 24%; background: linear-gradient(180deg, rgba(5,7,8,.72) 0%, rgba(5,7,8,0) var(--top)), linear-gradient(90deg, rgba(5,7,8,.9) 0%, rgba(5,7,8,.84) 42%, rgba(5,7,8,.2) 60%, rgba(5,7,8,0) 74%); } /* whoever pays for paint wants to see it */ .foc-priv[data-tab=service] > .foc-shade { --top: 52%; } .foc-priv.foc-pres > .foc-shade.full { --top: 20%; background: linear-gradient(180deg, rgba(5,7,8,.55) 0%, rgba(5,7,8,0) var(--top)), linear-gradient(90deg, rgba(5,7,8,.88) 0%, rgba(5,7,8,.82) 48%, rgba(5,7,8,.3) 70%, rgba(5,7,8,.2) 100%); }
.foc-priv .pv-money { font: 600 40u/1 'FOC Cond', sans-serif; letter-spacing: .03em; color: var(--ink); margin-bottom: -4u; }
.pv-tabs { position: absolute; left: 0; top: 76u; right: 0; justify-content: space-between; gap: 12u; }
.foc-priv .pv-tabs .foc-tab { font-size: 34u; white-space: nowrap; opacity: .74; letter-spacing: .035em; }
.foc-priv .pv-tabs .foc-tab:is(.on,:hover) { opacity: 1; }
.pv-sign:not(:empty) { position: absolute; inset: 0; z-index: 4; display: grid; grid-template: repeat(3, 110u) / repeat(3, 250u); place-content: center; gap: 8u; background: rgba(10,12,13,.78); box-shadow: 0 0 0 200u rgba(10,12,13,.78); }
.pv-sign button { background: #2d3031; border-bottom: 4u solid #8b8e8b; padding: 12u; display: flex; align-items: center; justify-content: center; gap: 16u; font: 600 36u/1 'FOC Cond', sans-serif; text-transform: uppercase; }
.pv-sign .up { grid-area: 1/2; } .pv-sign .left { grid-area: 2/1; } .pv-sign .ok { grid-area: 2/2; } .pv-sign .right { grid-area: 2/3; } .pv-sign .down { grid-area: 3/2; }
.pv-sign button:hover, .pv-sign button.ok { color: var(--sig); border-bottom-color: var(--sig); }
.foc-priv:has(.pv-sign:not(:empty)) .foc-prompts { z-index: 5; }
.foc-priv.alone .pv-tabs { display: none; }
.pv-holder { position: absolute; left: 0; right: 0; top: 156u; bottom: 66u; }
.foc-priv.alone .pv-holder { top: 82u; }
.pv-page { position: absolute; inset: 0; }

/* rows and the card beside them */
.pv-rows { position: absolute; left: 0; top: 0; bottom: 0; width: 830u; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; scrollbar-width: none; pointer-events: auto; }
.foc:has(.foc-priv.is-in) .foc-toast { left: auto; right: var(--pad-x); bottom: calc(var(--pad-y) - 8u); transform: translate(0, 12u); } .foc:has(.foc-priv.is-in) .foc-toast.is-in { transform: none; } /* beside the keys, where no price is */
.pv-rows { padding-bottom: 30u; -webkit-mask-image: linear-gradient(#000 calc(100% - var(--u)*34), transparent); mask-image: linear-gradient(#000 calc(100% - var(--u)*34), transparent); } /* the row that is cut by the edge fades instead */
.pv-rows::-webkit-scrollbar, .pv-paper::-webkit-scrollbar, .pv-bank::-webkit-scrollbar, .pv-body::-webkit-scrollbar, .pv-receipt::-webkit-scrollbar { display: none; }
.pv-head { white-space: nowrap; gap: 16u; display: flex; align-items: baseline; justify-content: space-between; padding: 20u 18u 7u 20u; border-bottom: var(--hairline) solid var(--hair); font: 500 22u/1 'FOC Cond', sans-serif; letter-spacing: .16em; text-transform: uppercase; color: var(--dim); }
.pv-head:first-child { padding-top: 4u; }
.pv-head b { font-weight: 600; color: var(--sig); letter-spacing: .08em; }
.pv-row { position: relative; display: flex; align-items: center; min-height: 62u; padding: 7u 18u 7u 20u; border-bottom: var(--hairline) solid var(--faint); cursor: pointer; }
.pv-row::before { content: ''; position: absolute; left: 0; top: 11u; bottom: 11u; width: 6u; background: var(--sig); transform: scaleY(0); transition: transform .18s var(--ease); }
.pv-row.is-focus { background: linear-gradient(90deg, rgba(243,240,232,.13), rgba(243,240,232,.04)); }
.pv-row.is-focus::before { transform: scaleY(1); }
.pv-row .k { flex: 1; min-width: 0; font: 500 29u/1.1 'FOC Text', sans-serif; color: var(--ink); }
.pv-row .k small { display: block; margin-top: 3u; font: 400 21u/1.15 'FOC Text', sans-serif; color: var(--dim); }
.pv-row .v { display: flex; align-items: center; gap: 12u; padding-left: 18u; font: 600 28u/1 'FOC Cond', sans-serif; letter-spacing: .03em; white-space: nowrap; text-align: right; }
.pv-row .v i { font-style: normal; font-weight: 500; color: var(--dim); margin-right: 14u; }
.pv-row .v i.bad { color: #ff9a62; }
.pv-row .v b.used { color: var(--good); } .pv-row .v b.dim { color: var(--dim); font-weight: 500; }
.pv-row.mild .k, .pv-row.mild .v { color: var(--dim); }
.pv-row.on .v { color: var(--sig); }
.pv-row.big { min-height: 82u; } .pv-row.big .k { font: 600 41u/1 'FOC Cond', sans-serif; letter-spacing: .02em; text-transform: uppercase; } .pv-row.big .k small { text-transform: none; letter-spacing: 0; margin-top: 7u; }
.foc-priv .chev { width: 44u; height: 44u; display: grid; place-items: center; color: var(--sig); font: 600 36u/1 'FOC Cond', sans-serif; pointer-events: auto; opacity: .35; }
.pv-row.is-focus .chev, .bid .chev { opacity: 1; } .foc-priv .chev .foc-ico { width: 22u; height: 22u; }
.pv-pips { display: inline-flex; gap: 6u; margin-right: 18u; vertical-align: -1u; } .pv-pips i { width: 17u; height: 17u; margin: 0 !important; border: max(1px, 2u) solid rgba(243,240,232,.5); } .pv-pips i.on { background: var(--sig); border-color: var(--sig); }
.pv-card { position: absolute; right: 0; top: 0; width: 640u; max-height: 100%; display: flex; flex-direction: column; padding: 24u 26u 26u; background: rgba(9,11,12,.86); border-top: 5u solid var(--sig); pointer-events: auto; }
.pv-card.empty { display: none; }
.pv-body { min-height: 0; overflow-y: auto; touch-action: pan-y; scrollbar-width: none; font-size: 25u; line-height: 1.32; }
.pv-card.long .pv-body { -webkit-mask-image: linear-gradient(#000 calc(100% - var(--u)*44), transparent); mask-image: linear-gradient(#000 calc(100% - var(--u)*44), transparent); padding-bottom: 34u; }
.pv-body > * + * { margin-top: 13u; } .pv-body .dim { color: var(--dim); font-size: 23u; } .pv-body .sig { color: var(--sig); }
.pv-title b { display: block; font: 600 42u/1 'FOC Cond', sans-serif; letter-spacing: .015em; } .pv-title small { display: block; margin-top: 7u; color: var(--dim); font-size: 23u; }
.foc-priv .quote { font: italic 400 26u/1.3 Georgia, 'Times New Roman', serif; color: #f4e3b5; }
.pv-star { color: var(--sig); } .pv-star .foc-ico, .fine .foc-ico { width: 26u; height: 26u; } .pv-body .fine { display: flex; align-items: center; gap: 10u; color: var(--sig); font-size: 24u; margin-top: 6u; }
.foc-priv .want { font: 600 30u/1.15 'FOC Cond', sans-serif; letter-spacing: .02em; color: var(--sig); }
.pv-buttons { display: flex; flex-wrap: wrap; gap: 12u; margin-top: 20u; } .pv-buttons:empty { display: none; }
.pv-press { max-width: 100%; padding: 11u 20u 10u; border: max(1.5px, 2u) solid var(--hair); font: 600 26u/1.15 'FOC Cond', sans-serif; letter-spacing: .04em; pointer-events: auto; transition: background .15s, color .15s; }
.pv-press:hover, .pv-press.is-focus { background: var(--sig); border-color: var(--sig); color: #14110a; }
.pv-press.armed { background: var(--bad); border-color: var(--bad); color: #fff; }
.pv-press.grave:hover, .pv-press.grave.is-focus { background: var(--bad); border-color: var(--bad); color: #fff; }
.pv-press.off, .pv-press.off:hover { color: var(--dim); background: none; border-color: var(--faint); cursor: default; } .pv-press.off.is-focus { border-color: var(--dim); }
.pv-facts { display: grid; grid-template-columns: 1fr auto; font-size: 24u; } .pv-facts dt { color: var(--dim); padding: 4u 0; border-bottom: var(--hairline) solid var(--faint); } .pv-facts dd { font: 600 25u/1.3 'FOC Cond', sans-serif; padding: 4u 0; text-align: right; border-bottom: var(--hairline) solid var(--faint); } .pv-facts .better { color: var(--good); } .pv-facts .worse { color: #ff9a62; }
.pv-gain { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4u 14u; } .pv-gain span { font-size: 21u; color: var(--dim); } .pv-gain b { display: block; font: 600 30u/1.1 'FOC Cond', sans-serif; color: var(--ink); } .pv-gain .better b, .pv-beside .better { color: var(--good); } .pv-gain .worse b, .pv-beside .worse { color: #ff9a62; }
.pv-beside { display: grid; grid-template-columns: 1fr auto auto; gap: 3u 26u; font-size: 23u; color: var(--dim); align-items: baseline; } .pv-beside small { font-size: 20u; text-align: right; } .pv-beside b { font: 600 25u/1.25 'FOC Cond', sans-serif; color: var(--ink); text-align: right; }
.pv-roads { list-style: none; } .pv-roads li { display: flex; justify-content: space-between; gap: 16u; padding: 4u 0; border-bottom: var(--hairline) solid var(--faint); font-size: 23u; } .pv-roads b { font-weight: 500; flex: 1; } .pv-roads i { font: 600 23u/1.3 'FOC Cond', sans-serif; color: var(--sig); } .pv-roads span { color: var(--dim); white-space: nowrap; }
.pv-prizes { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4u 14u; font: 600 25u/1.15 'FOC Cond', sans-serif; } .pv-prizes small { display: inline-block; width: 40u; color: var(--dim); font: 400 20u/1 'FOC Text', sans-serif; }
.pv-checks { list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 5u 14u; font-size: 23u; } .pv-checks li { display: flex; flex-wrap: wrap; align-items: center; } .pv-checks small { color: var(--dim); width: 100%; padding-left: 32u; } .pv-checks .no { color: #ff9a62; } .pv-checks.one { grid-template-columns: 1fr; } .pv-row .v .sig { color: #ff9a62; }
.pv-tick { display: inline-grid; place-items: center; width: 22u; margin-right: 10u; color: var(--good); } .pv-tick.no { color: var(--bad); } .pv-tick .foc-ico { width: 20u; height: 20u; }

/* the paper is a paper */
.pv-paper { position: absolute; left: 0; top: 0; bottom: 0; width: 1040u; padding: 14u 26u 14u; overflow-y: auto; touch-action: pan-y; scrollbar-width: none; pointer-events: auto; color: var(--print); background: var(--paper) linear-gradient(100deg, rgba(120,95,50,.13), rgba(255,255,255,.14) 22%, rgba(120,95,50,.05) 49.7%, rgba(80,60,30,.2) 50%, rgba(255,255,255,.12) 52%, rgba(120,95,50,.12)); font-family: Georgia, 'Times New Roman', 'Liberation Serif', serif; box-shadow: 0 10u 50u rgba(0,0,0,.5); }
.pv-paper .mast { display: flex; align-items: baseline; justify-content: space-between; border-bottom: 4u double var(--print); padding-bottom: 8u; } .pv-paper .mast b { font-size: 42u; line-height: 1; letter-spacing: -.01em; } .pv-paper .mast small { font-size: 19u; font-style: italic; }
.pv-paper .news { padding: 5u 0 6u; font-size: 20u; font-style: italic; text-align: center; border-bottom: var(--hairline) solid rgba(31,28,24,.5); }
.pv-paper .ads { display: grid; grid-template-columns: 1fr 1fr; column-gap: 34u; position: relative; } .pv-paper .ads::before { content: ''; position: absolute; left: 50%; top: 14u; bottom: 10u; width: var(--hairline); background: rgba(31,28,24,.4); }
.pv-paper .ad { position: relative; padding: 13u 10u 10u; border-bottom: var(--hairline) solid rgba(31,28,24,.4); cursor: pointer; display: flex; flex-direction: column; min-height: 168u; }
.pv-paper h4 { font: 700 29u/1 Georgia, 'Times New Roman', serif; letter-spacing: -.01em; text-transform: uppercase; } .pv-paper .facts { margin-top: 3u; font-size: 20u; } .pv-paper .ad p { flex: 1; margin: 5u 0; font-size: 22u; line-height: 1.22; }
.pv-paper .foot { display: flex; justify-content: space-between; align-items: baseline; font-size: 20u; font-style: italic; } .pv-paper .foot b { font: 700 31u/1 Georgia, serif; }
.pv-paper .ad.gone > :not(.stamp):not(.ring) { opacity: .38; } .pv-paper .stamp { position: absolute; left: 50%; top: 44%; transform: translate(-50%, -50%) rotate(-9deg); padding: 6u 18u 4u; border: 4u solid var(--pencil); color: var(--pencil); font: 700 38u/1 'FOC Cond', sans-serif; letter-spacing: .12em; text-transform: uppercase; opacity: .85; }
.pv-paper .ring { position: absolute; left: -10u; right: -10u; top: 0; bottom: 0; width: calc(100% + var(--u)*20); height: 100%; opacity: 0; pointer-events: none; } .pv-paper .ring path { fill: none; stroke: var(--pencil); stroke-width: max(2px, 4u); stroke-linecap: round; stroke-dasharray: 2200; stroke-dashoffset: 2200; } .pv-paper .ad.is-focus .ring { opacity: .9; } .pv-paper .ad.is-focus .ring path { stroke-dashoffset: 0; transition: stroke-dashoffset .5s ease-out; }
.pv-paper .box { margin-top: 11u; padding: 7u 14u; border: max(1.5px, 2u) solid var(--print); font-size: 21u; line-height: 1.3; }
.pv-paperpage .pv-card { width: 640u; }
.pv-card .jobs > div { display: grid; grid-template-columns: 1fr auto 84u; column-gap: 14u; padding: 6u 0; border-bottom: var(--hairline) solid var(--faint); } .pv-card .jobs i { font-style: normal; color: #ff9a62; } .pv-card .jobs b { font: 600 26u/1.2 'FOC Cond', sans-serif; text-align: right; } .pv-card .jobs small { grid-column: 1 / 4; color: var(--dim); font-size: 21u; }
.pv-card .bid { display: flex; align-items: center; justify-content: center; gap: 26u; } .pv-card .bid b { min-width: 220u; text-align: center; font: 700 78u/1 'FOC Cond', sans-serif; } .pv-card .bid .chev { width: 64u; height: 64u; font-size: 56u; }

/* starting over: the buttons are in the corner where nothing else ever is */
.pv-bill { width: 900u; bottom: auto; max-height: 100%; } .pv-bill .lot { display: grid; grid-template-columns: 90u 1fr auto; gap: 16u; align-items: baseline; padding: 11u 4u 10u; border-bottom: var(--hairline) solid rgba(31,28,24,.4); font-size: 25u; line-height: 1.2; } .pv-bill .lot small { font-size: 20u; font-style: italic; } .pv-bill .lot b { font: 700 27u/1.1 Georgia, serif; text-align: right; }
.pv-overpage .pv-buttons { position: absolute; right: 0; bottom: 0; margin: 0; } .pv-overpage .pv-press:not(.is-focus):not(:hover) { background: rgba(9,11,12,.8); }

/* the mantelpiece */
.pv-shelf { position: absolute; left: 0; right: 0; top: 0; display: grid; grid-template-columns: repeat(5, 1fr); gap: 10u; padding: 0 30u; border-bottom: 14u solid #4a3423; box-shadow: 0 5u 0 #2e2016, 0 26u 40u rgba(0,0,0,.45); }
.pv-shelf > div { text-align: center; padding-bottom: 0; } .pv-shelf .foc-cup { display: block; width: 190u; height: 190u; margin: 0 auto -8u; color: var(--dim); }
.pv-labels { position: absolute; left: 0; right: 0; top: 214u; display: grid; grid-template-columns: repeat(5, 1fr); gap: 10u; padding: 0 30u; text-align: center; } .pv-labels b { display: block; font: 600 31u/1.1 'FOC Cond', sans-serif; letter-spacing: .02em; } .pv-labels small { display: block; margin-top: 3u; font-size: 22u; color: var(--dim); } .pv-labels b .foc-ico { display: inline-block; width: 24u; height: 24u; color: var(--sig); margin: 0 -32u 0 8u; vertical-align: -3u; }
.pv-album, .pv-sums { background: rgba(6, 8, 10, .62); } .pv-album { display: flex; flex-direction: column; bottom: 0; position: absolute; left: 0; top: 322u; width: 900u; } .pv-album .cars { overflow: auto; overscroll-behavior: contain; touch-action: pan-y; display: grid; grid-template-columns: 1fr 1fr; column-gap: 40u; } .pv-album .cars > div { display: flex; justify-content: space-between; align-items: baseline; padding: 8u 20u 7u; border-bottom: var(--hairline) solid var(--faint); font: 500 27u/1.1 'FOC Text', sans-serif; } .pv-album .cars b { font: 600 25u/1 'FOC Cond', sans-serif; color: var(--dim); } .pv-album .cars .no { color: var(--dim); opacity: .55; }
.pv-sums { position: absolute; right: 0; top: 322u; width: 640u; } .pv-sums .pv-facts { padding: 0 20u 6u; }
.foc.compact .pv-shelf { padding: 0 10u; border-bottom-width: 9u; } .foc.compact .pv-shelf .foc-cup { width: 88u; height: 88u; margin-bottom: -4u; } .foc.compact .pv-labels { top: 100u; padding: 0 10u; } .foc.compact .pv-labels b { font-size: 24u; } .foc.compact .pv-labels small { font-size: 19u; margin-top: 0; } .foc.compact .pv-labels b .foc-ico { width: 19u; height: 19u; margin: 0 -24u 0 5u; }
.foc.compact .pv-album { top: 162u; width: 660u; } .foc.compact .pv-album .cars { column-gap: 20u; } .foc.compact .pv-album .cars > div { padding: 3u 8u 2u; font-size: 21u; } .foc.compact .pv-album .cars b { font-size: 20u; } .foc.compact .pv-album .pv-head, .foc.compact .pv-sums .pv-head { padding: 4u 8u 4u; font-size: 19u; } .foc.compact .pv-sums { top: 162u; width: 500u; } .foc.compact .pv-sums .pv-facts { padding: 0 8u 2u; } .foc.compact .pv-sums .pv-facts dt, .foc.compact .pv-sums .pv-facts dd { font-size: 21u; }

/* the bank statement */
.pv-bank { position: absolute; left: 0; top: 0; bottom: 0; width: 1120u; padding: 22u 34u 26u; overflow-y: auto; touch-action: pan-y; scrollbar-width: none; pointer-events: auto; color: #20262c; background: #e4ebe6; box-shadow: 0 10u 50u rgba(0,0,0,.5); font-size: 24u; line-height: 1.25; }
.pv-bank .mast { display: flex; justify-content: space-between; align-items: baseline; padding-bottom: 12u; border-bottom: 3u solid #2c5a4a; color: #2c5a4a; } .pv-bank .mast b { font: 600 36u/1 'FOC Cond', sans-serif; letter-spacing: .02em; } .pv-bank .mast small { font-size: 22u; }
.pv-bank .line { display: grid; grid-template-columns: 120u 1fr 140u 140u; gap: 14u; padding: 7u 0; } .pv-bank .line.first { border-top: var(--hairline) solid rgba(32,38,44,.28); } .pv-bank .w { color: #5d6b66; } .pv-bank .n { text-align: right; font: 600 25u/1.2 'FOC Cond', sans-serif; } .pv-bank .in { color: #1b7a3c; } .pv-bank .end { margin-top: 18u; text-align: center; color: #5d6b66; font-style: italic; }

/* the service park */
.pv-clock { position: absolute; left: 0; right: 0; top: 0; display: flex; align-items: center; gap: 30u; height: 86u; }
.pv-clock .left { display: flex; align-items: baseline; gap: 12u; } .pv-clock .left b { font: 700 92u/.9 'FOC Cond', sans-serif; min-width: 82u; text-align: right; } .pv-clock .left small { font-size: 24u; color: var(--dim); } .pv-clock .late b, .pv-clock .cost.late { color: var(--bad); }
.pv-clock .boxes { flex: 1; display: flex; gap: 5u; height: 46u; } .pv-clock .boxes i { flex: 1; border: max(1.5px, 2u) solid rgba(243,240,232,.6); } .pv-clock .boxes i.over { border-color: rgba(255,90,74,.5); } .pv-clock .boxes i.edge { margin-left: 12u; } .pv-clock .boxes i.gone { background: rgba(243,240,232,.62); } .pv-clock .boxes i.over.gone { background: var(--bad); border-color: var(--bad); }
.pv-clock .boxes i.plan { background: var(--sig); border-color: var(--sig); animation: pv-think 1s ease-in-out infinite alternate; } .pv-clock .boxes i.plan.over { background: #ff7a4a; } @keyframes pv-think { to { opacity: .45; } }
.pv-clock .cost { width: 250u; text-align: right; font-size: 23u; color: var(--dim); }
.pv-next { position: absolute; left: 0; top: 98u; font-size: 26u; } .pv-next b { font-weight: 500; color: var(--sig); } .pv-next span { color: var(--dim); }
/* the wall calendar: four sheets, the one that is chosen in front */
.pv-weeks { position: absolute; left: 0; right: 0; top: 0; height: 158u; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16u; pointer-events: auto; }
.pv-weeks .sheet { display: flex; flex-direction: column; align-items: stretch; gap: 0; padding: 0 16u 4u; text-align: left; position: relative; color: #3a352e; background: #a39c8c; border: 0; border-radius: 4u; cursor: pointer; font: 500 23u/1.12 'FOC Text', sans-serif; overflow: hidden; } .pv-weeks .sheet.is-on { color: #2a2622; background: #f3ecdb; box-shadow: 0 0 0 4u var(--sig); }
.pv-weeks .top { display: flex; align-items: baseline; justify-content: space-between; gap: 10u; margin: 0 -16u 5u; padding: 6u 16u; background: #7d3026; color: #f0e2cf; } .pv-weeks .is-on .top { background: #a8392c; color: #fff6e6; } .pv-weeks .top b { font: 700 30u/1 'FOC Cond', sans-serif; } .pv-weeks .top small { font-size: 20u; }
.pv-weeks span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .pv-weeks span::before { content: ''; display: inline-block; width: 13u; height: 13u; margin-right: 10u; border-radius: 50%; background: #8d8676; } .pv-weeks .rally { font-weight: 700; } .pv-weeks .rally::before { background: #d9641f; } .pv-weeks .cross { font-weight: 700; } .pv-weeks .cross::before { background: #7a45c9; } .pv-weeks .sheet i { position: absolute; right: 16u; bottom: 7u; font-style: normal; font-size: 20u; color: #a8392c; }
.pv-calendar .pv-rows, .pv-calendar .pv-card { top: 174u; } .pv-calendar .pv-card { max-height: calc(100% - var(--u)*174 + var(--u)*56); padding: 18u 26u 18u; } /* down beside the keys: this card has the most to say */ .foc:not(.compact) .pv-calendar .pv-body { line-height: 1.28; }
.pv-service .pv-rows, .pv-service .pv-card { top: 156u; } .pv-service .pv-card { max-height: calc(100% - var(--u)*156); }

/* after a drive */
.foc-pres .main { position: absolute; left: 0; top: 104u; width: 1080u; } .foc-pres .main > .t { font: 700 150u/.95 'FOC Cond', sans-serif; margin-top: 14u; } .foc-pres .main > .t small { font-size: 52u; font-weight: 600; margin-left: 20u; color: var(--dim); }
.foc-pres .sub { font: 500 34u/1.2 'FOC Cond', sans-serif; letter-spacing: .03em; color: var(--dim); } .foc-pres .words { margin-top: 26u; font-size: 29u; max-width: 860u; } .foc-pres .open { color: var(--sig); } .foc-pres .full .foc-trow { height: 43u; } .foc-pres .full .words { margin-top: 18u; } .foc-pres .rows { margin-top: 22u; width: 820u; }
.foc-pres .foc-trow small { margin-left: 16u; font: italic 400 21u/1 Georgia, serif; color: var(--dim); text-transform: none; letter-spacing: 0; }
.foc-pres .foc-stamp { position: absolute; right: 40u; top: 60u; } .foc-pres .foc-stamp.bad { color: #ff9a62; border-color: #ff9a62; }
.foc-pres .cones { display: grid; grid-template-columns: repeat(12, 34u); gap: 12u 16u; margin-top: 30u; } .foc-pres .cones i { width: 0; height: 0; border: 15u solid transparent; border-top: 34u solid #d9a05b; border-bottom: 0; position: relative; margin-top: 18u; } .foc-pres .cones i::before { content: ''; position: absolute; left: -16u; top: -52u; width: 32u; height: 26u; border-radius: 50% 50% 20% 20%; background: #f6d9e0; } .foc-pres .cones i.soft::before { height: 14u; top: -41u; background: #d9b9a0; } .foc-pres .cones i.gone { opacity: .22; transform: rotate(150deg); }
.pv-receipt { position: absolute; right: 30u; top: 92u; width: 470u; max-height: calc(100% - var(--u)*190); overflow-y: auto; touch-action: pan-y; scrollbar-width: none; pointer-events: auto; padding: 26u 28u 34u; background: #f4f1e6; color: #22211e; font: 400 23u/1.25 'Courier New', 'Liberation Mono', monospace; box-shadow: 0 16u 60u rgba(0,0,0,.55); transform-origin: top right; clip-path: polygon(0 0, 100% 0, 100% calc(100% - var(--u)*10), 96% 100%, 92% calc(100% - var(--u)*10), 88% 100%, 84% calc(100% - var(--u)*10), 80% 100%, 76% calc(100% - var(--u)*10), 72% 100%, 68% calc(100% - var(--u)*10), 64% 100%, 60% calc(100% - var(--u)*10), 56% 100%, 52% calc(100% - var(--u)*10), 48% 100%, 44% calc(100% - var(--u)*10), 40% 100%, 36% calc(100% - var(--u)*10), 32% 100%, 28% calc(100% - var(--u)*10), 24% 100%, 20% calc(100% - var(--u)*10), 16% 100%, 12% calc(100% - var(--u)*10), 8% 100%, 4% calc(100% - var(--u)*10), 0 100%); }
.pv-receipt .top { text-align: center; padding-bottom: 12u; } .pv-receipt .top b { display: block; font-size: 28u; } .pv-receipt .top small { font-size: 20u; } .pv-receipt .l { display: flex; justify-content: space-between; gap: 14u; padding: 4u 0; } .pv-receipt .l small { display: block; font-size: 19u; opacity: .66; } .pv-receipt .l b { white-space: nowrap; } .pv-receipt .sum { font-weight: 700; font-size: 26u; } .pv-receipt .rule { margin-top: 8u; padding: 8u 0 5u; border-top: max(1.5px, 2u) dashed rgba(34,33,30,.5); font-size: 20u; } .pv-receipt .end { margin-top: 14u; text-align: center; font-size: 20u; }

/* small screens */
.foc.compact .pv-tabs { top: 52u; gap: 8u; margin: 0; } .foc.compact .pv-tabs .foc-tab { font-size: 27u; padding: 5u 0 6u; } .foc.compact .foc-priv .pv-money { font-size: 32u; }
.foc.compact .pv-holder { top: 106u; bottom: 62u; } .foc.compact .foc-priv.alone .pv-holder { top: 54u; }
.foc.compact .pv-rows { width: 640u; } .foc.compact .pv-card, .foc.compact .pv-paperpage .pv-card { width: 540u; padding: 14u 20u 16u; } .foc.compact .pv-row { min-height: 56u; } .foc.compact .pv-row .k { font-size: 27u; } .foc.compact .pv-row.big { min-height: 66u; } .foc.compact .pv-row.big .k { font-size: 34u; }
.foc.compact .pv-head { letter-spacing: .1em; padding-top: 14u; } .foc.compact .pv-title b { font-size: 34u; } .foc.compact .pv-title small { margin-top: 3u; } .foc.compact .pv-body { font-size: 22u; line-height: 1.25; } .foc.compact .pv-body .quote { font-size: 23u; line-height: 1.2; } .foc.compact .pv-facts .same { display: none; } .foc.compact .pv-facts dt, .foc.compact .pv-facts dd { padding: 1u 0; font-size: 22u; } .foc.compact .pv-gain b { font-size: 26u; } .foc.compact .pv-beside { font-size: 21u; gap: 0 18u; } .foc.compact .pv-beside b { font-size: 23u; } .foc.compact .pv-beside small { font-size: 19u; } .foc.compact .pv-roads li { padding: 1u 0; font-size: 22u; } .foc.compact .pv-prizes { font-size: 23u; gap: 1u 10u; } .foc.compact .pv-checks { font-size: 21u; gap: 2u 10u; } .foc.compact .pv-card .jobs small { display: none; } .foc.compact .pv-card .jobs > div { padding: 3u 0; } .foc.compact .foc-priv .want { font-size: 27u; } .foc.compact .pv-body > * + * { margin-top: 8u; } .foc.compact .pv-buttons { margin-top: 10u; gap: 10u; } .foc.compact .pv-press { padding: 11u 16u 10u; font-size: 25u; }
.foc.compact .pv-paper { width: 680u; padding: 12u 18u 18u; } .foc.compact .pv-paper .mast b { font-size: 30u; } .foc.compact .pv-paper .ads { column-gap: 24u; } .foc.compact .pv-paper .ad { min-height: 150u; padding: 12u 8u 10u; } .foc.compact .pv-paper h4 { font-size: 25u; } .foc.compact .pv-paper .ad p { font-size: 22u; } .foc.compact .pv-paperpage .pv-card { width: 510u; }
.foc.compact .pv-bill { width: 660u; } .foc.compact .pv-bill .lot { grid-template-columns: 66u 1fr auto; padding: 5u 2u; font-size: 22u; } .foc.compact .pv-bill .lot small { font-size: 18u; } .foc.compact .pv-bill .lot b { font-size: 23u; } .foc.compact .pv-bill .box { margin-top: 8u; padding: 6u 12u; }
.foc.compact .pv-bank { width: 940u; padding: 14u 24u 18u; } .foc.compact .pv-bank .line { grid-template-columns: 96u 1fr 110u 110u; }
.foc.compact .pv-weeks { height: 122u; gap: 12u; } .foc.compact .pv-weeks .sheet { font-size: 20u; gap: 0; padding: 0 12u 4u; } .foc.compact .pv-weeks .top { margin: 0 -12u 2u; padding: 3u 12u; } .foc.compact .pv-weeks .top b { font-size: 24u; } .foc.compact .pv-weeks .top small { font-size: 18u; } .foc.compact .pv-weeks .sheet i { display: none; } .foc.compact .pv-calendar .pv-rows, .foc.compact .pv-calendar .pv-card { top: 130u; } .foc.compact .pv-calendar .pv-card { max-height: calc(100% - var(--u)*130); padding: 8u 18u 10u; }
.foc.compact .pv-clock { height: 58u; gap: 20u; } .foc.compact .pv-clock .left b { font-size: 62u; min-width: 58u; } .foc.compact .pv-clock .boxes { height: 34u; gap: 4u; } .foc.compact .pv-next { top: 62u; font-size: 22u; } .foc.compact .pv-service .pv-rows, .foc.compact .pv-service .pv-card { top: 100u; } .foc.compact .pv-service .pv-card { max-height: calc(100% - var(--u)*100); }
.foc.compact .foc-pres .main { top: 54u; width: 680u; } .foc.compact .foc-pres .main > .t { font-size: 84u; margin-top: 4u; } .foc.compact .foc-pres .main > .t small { font-size: 34u; } .foc.compact .foc-pres .foc-prompts { display: none; } .foc.compact .foc-pres .foc-trow { height: 34u; font-size: 23u; } .foc.compact .foc-pres .foc-trow .t, .foc.compact .foc-pres .foc-trow .d { font-size: 25u; } .foc.compact .foc-pres .long .l:not(.sum) small { display: none; } .foc.compact .foc-pres .long .l { padding: 1u 0; } .foc.compact .foc-pres .long .rule { margin: 5u 0; padding-top: 5u; } .foc.compact .foc-pres .long .end { display: none; } .foc.compact .foc-pres .long .top { padding-bottom: 5u; } .foc.compact .foc-pres .sub { font-size: 27u; } .foc.compact .foc-pres .words { font-size: 24u; margin-top: 14u; } .foc.compact .foc-pres .full .foc-trow { height: 27u; font-size: 21u; } .foc.compact .foc-pres .full .foc-trow .t, .foc.compact .foc-pres .full .foc-trow .d { font-size: 22u; } .foc.compact .foc-pres .full .words { margin-top: 7u; font-size: 23u; line-height: 1.12; } .foc.compact .foc-pres .rows { width: 660u; margin-top: 8u; } .foc.compact .pv-receipt { width: 430u; top: 46u; right: 0; max-height: calc(100% - var(--u)*60); padding: 12u 22u 24u; font-size: 21u; } .foc.compact .foc-pres .foc-stamp { right: 0; top: 34u; } .foc.compact .foc-pres .cones { gap: 8u 12u; margin-top: 14u; }
` + CROSSBAR_CSS + MAP_CSS + DEALER_CSS + TUNER_CSS + CABINET_CSS + PROGRAMME_CSS;
