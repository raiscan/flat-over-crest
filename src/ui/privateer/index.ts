/** The career for grown-ups: a map, two handfuls of pages, and a few that have the screen to themselves: the start line, the service park, the mantelpiece, and the one where all of it begins again. */
import { table } from '../../gfx/atlas/visit.ts';
import type { Motor } from '../../shared/privateer/motor.ts';
import { Prompts, keyGlyph, pageHead, type Ctx, type Screen } from '../core.ts';
import { css } from '../css.ts';
import { h, toggle } from '../dom.ts';
import type { NavInput } from '../types.ts';
import { CROSSBAR_CSS } from '../crossbar.ts';
import { CLUB_CSS } from './track.ts';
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
/** Neighbours belong together: what is on, the car, the shops, the money. The shoulders go from one to the next, round and round */
const TABS = { map: 'Map', calendar: 'Calendar', events: 'Licences', cups: 'Cups', garage: 'Garage', tuner: 'Tuning', setup: 'Set-up', dealer: 'Dealers', paper: 'Paper', bank: 'Bank' } as const, FIRST: readonly Door[] = ['garage', 'dealer', 'bank'];
const names = Object.keys(TABS) as Door[];

export class PrivateerScreen implements Screen {
  readonly el: HTMLElement; private tab: Tab = 'map'; private made: Partial<Record<Tab, Page>> = {}; private holder = h('div', 'pv-holder'); private bar = h('div', 'foc-tabs pv-tabs rise'); private ends = [h('span', 'end'), h('span', 'end')]; private tabs: HTMLElement[]; private prompts: Prompts; private money = h('div', 'pv-money'); private week = h('b', ''); /** somebody stands at the start line, and has only gone back to the garage for a moment */ private waits = false;
  private sh: Shell; private backFromClub?: { tab: Tab; row: string };
  constructor(private ctx: Ctx) {
    this.sh = { ctx, book: ctx.host.privateer.book, go: (tab, row) => this.show(tab, row), line: (kind, id) => { const page = (this.made.line ??= this.make('line')) as LinePage, on = page.on = { kind, id }; ctx.host.ahead?.(this.sh.book.roads(on)[0]!); this.show('line', 'go'); }, /* its files set off while one still looks at the car */ changed: () => this.changed(), show: (m: Motor | null) => ctx.host.privateer.show(m), renew: () => { this.sh.book.begin(); this.made = {}; this.show('map'); ctx.toast('Behind the flour: another biscuit tin'); } };
    if (ctx.host.privateer.practise) this.sh.practise = test => {
      this.backFromClub = { tab: this.tab, row: test ?? 'track' };
      ctx.host.privateer.practise!(test);
    };
    this.tabs = names.map(tab => { const b = h('button', 'foc-tab' + (FIRST.includes(tab) ? ' first' : ''), TABS[tab]); b.type = 'button'; b.addEventListener('click', () => { ctx.host.sound('move'); this.show(tab); }); return b; });
    this.bar.append(this.ends[0]!, ...this.tabs, this.ends[1]!);
    this.prompts = new Prompts(ctx); const head = pageHead('Privateer / ', this.money); head.querySelector('.where')!.lastChild!.replaceWith(this.week);
    this.el = h('div', 'foc-screen foc-priv', h('div', 'foc-shade wide'), h('div', 'foc-safe', head, this.bar, this.holder, this.prompts.el)); this.shoulders();
  }
  private make(tab: Tab): Page { const { sh } = this; switch (tab) { case 'desk': case 'map': return new MapPage(sh); case 'dealer': return new DealerPage(sh); case 'tuner': return new TunerPage(sh); case 'cups': return new CabinetPage(sh); case 'paper': return new PaperPage(sh); case 'garage': return new GaragePage(sh); case 'setup': return new SetupPage(sh); case 'calendar': return new CalendarPage(sh); case 'events': return new EventsPage(sh); case 'bank': return new BankPage(sh); case 'line': return new LinePage(sh); case 'service': return new ServicePage(sh); case 'over': return new OverPage(sh); case 'shelf': return new ShelfPage(sh); } }
  /** no other page beside it */ private get alone(): boolean { return this.tab === 'line' || this.tab === 'service' || this.tab === 'over' || this.tab === 'shelf'; }
  private get page(): Page { return this.made[this.tab] ??= this.make(this.tab); }
  private show(tab: Tab, row?: string): void {
    if (tab === 'desk') tab = 'map'; // old ways home
    const old = this.made[this.tab]; old?.leave?.(); this.tab = tab; this.waits = tab === 'line' || (this.waits && (tab === 'garage' || tab === 'tuner' || tab === 'setup')); const page = this.page; table.page = page instanceof MapPage ? page : undefined; this.holder.replaceChildren(page.el); this.el.dataset.tab = tab; toggle(this.el, 'alone', this.alone); this.tabs.forEach((b, i) => toggle(b, 'on', names[i] === tab));
    if (tab !== 'dealer' && (tab !== 'paper' || old instanceof DealerPage)) this.sh.show(null); page.enter(row); this.changed();
  }
  /** the signs of both shoulders, at the ends of the headings */
  private shoulders(): void { this.ends.forEach((e, i) => e.replaceChildren(keyGlyph(this.ctx, i ? 'tabR' : 'tabL'))); }
  private get exam(): string | undefined { const line = this.made.line; return line instanceof LinePage && line.on.kind === 'test' ? line.on.id : undefined; }
  again(id: string): void {
    const { book } = this.sh; if (book.event || book.bar('test', id) === 'closed') return;
    this.sh.line('test', id); (this.page as LinePage).again();
  }
  private changed(): void {
    const { book } = this.sh; this.money.textContent = pounds(book.money); this.week.textContent = `Week ${book.week}`; if (!this.made[this.tab]) return;
    const p = this.page.prompts(); /* a card that is being read, or whose buttons are lit: the row it belongs to steps back */ toggle(this.el, 'inside', !!this.page.deep);
    if (!p.some(x => x.nav === 'back')) p.push({ nav: 'back', label: this.tab === 'map' ? 'Race' : this.tab === 'line' ? this.exam ? 'Licences' : 'Calendar' : this.tab === 'shelf' ? 'Cups' : this.waits ? 'Start line' : 'Map' });
    if (!this.alone) p.push({ nav: 'tabL', pair: 'tabR', label: 'Page' });
    this.prompts.set(p);
  }
  enter(): void {
    const e = this.sh.book.event, dealer = this.made.dealer, back = this.backFromClub; this.backFromClub = undefined;
    if (back && !e && this.sh.book.motor) this.show(back.tab, back.row);
    else this.show(e?.service ? 'service' : dealer instanceof DealerPage && dealer.out ? 'dealer' : 'map', 'next');
  }
  leave(): void { table.page = undefined; this.made[this.tab]?.leave?.(); }
  refresh(): void { this.shoulders(); this.changed(); }
  /** nothing here is for somebody who is still learning to read, and half a sentence would be odd */ says(): string[] { return []; }
  nav(input: NavInput): void {
    const { ctx } = this; if (input === 'start') input = 'back';
    if (input === 'tabL' || input === 'tabR') { if (this.alone) return; const n = names.length; ctx.host.sound('move'); this.show(names[(names.indexOf(this.tab as Door) + (input === 'tabL' ? n - 1 : 1)) % n]!); return; }
    if (this.page.nav(input) || input !== 'back') return;
    ctx.host.sound('back');
    if (this.tab === 'map') ctx.open('race');
    else if (this.tab === 'line' && this.exam) this.show('events', this.exam);
    else this.show(this.tab === 'line' ? 'calendar' : this.tab === 'shelf' ? 'cups' : this.waits ? 'line' : 'map');
  }
}

export const PRIVATEER_CSS = CLUB_CSS + css`
.foc-priv { /* every list is this wide, and this is where the things beside it begin */ --list: 480u; --by: 508u; --paper: #ece5d3; --print: #1f1c18; --pencil: #c1281e; }
.foc-priv:not([data-tab=bank], [data-tab=shelf], [data-tab=over]) > .foc-shade { --top: 24%; background: linear-gradient(180deg, rgba(5,7,8,.72) 0%, rgba(5,7,8,0) var(--top)), linear-gradient(90deg, rgba(5,7,8,.9) 0%, rgba(5,7,8,.84) 42%, rgba(5,7,8,.2) 60%, rgba(5,7,8,0) 74%); } /* whoever pays for paint wants to see it */ .foc-priv[data-tab=service] > .foc-shade { --top: 52%; } .foc-priv.foc-pres > .foc-shade.full { --top: 20%; background: linear-gradient(180deg, rgba(5,7,8,.55) 0%, rgba(5,7,8,0) var(--top)), linear-gradient(90deg, rgba(5,7,8,.88) 0%, rgba(5,7,8,.82) 48%, rgba(5,7,8,.3) 70%, rgba(5,7,8,.2) 100%); }
.foc-priv .pv-money { font: 600 40u/1 'FOC Cond', sans-serif; letter-spacing: .03em; color: var(--ink); margin-bottom: -4u; }
/* The headings. Light stands for the page one is on, yellow for the marker */
.pv-tabs { position: absolute; left: 0; top: 70u; right: 0; margin: 0; gap: 5u; }
.foc-priv .pv-tabs .foc-tab { position: relative; font-size: 33u; white-space: nowrap; opacity: .78; letter-spacing: .035em; padding: 10u 15u 7u; } .pv-tabs .end { flex: none; margin: 0 12u 0 0; } .pv-tabs .foc-tab ~ .end { margin: 0 0 0 12u; } .foc.dev-mouse .pv-tabs .end, .foc.dev-touch .pv-tabs .end { display: none; }
.pv-tabs .foc-tab.first { margin-left: 37u; } .pv-tabs .foc-tab.first::before { content: ''; position: absolute; left: -22u; top: 10u; bottom: 6u; width: var(--hairline); background: var(--hair); }
.foc-priv .pv-tabs .foc-tab:hover { opacity: 1; } .foc-priv .pv-tabs .foc-tab.on { opacity: 1; background: var(--ink); color: #14110a; }
.foc-priv.alone .pv-tabs { display: none; }
.pv-holder { position: absolute; left: 0; right: 0; top: 156u; bottom: 66u; }
.foc-priv.alone .pv-holder { top: 82u; }
.pv-page { position: absolute; inset: 0; }

/* the list, the same on every page, and the card beside it */
.pv-rows { position: absolute; left: 0; top: 0; bottom: 0; width: var(--list); overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; scrollbar-width: none; pointer-events: auto; }
.foc:has(.foc-priv.is-in) .foc-toast { left: auto; right: var(--pad-x); bottom: calc(var(--pad-y) - 8u); transform: translate(0, 12u); } .foc:has(.foc-priv.is-in) .foc-toast.is-in { transform: none; } /* beside the keys, where no price is */
.pv-rows { padding-bottom: 30u; -webkit-mask-image: linear-gradient(#000 calc(100% - var(--u)*34), transparent); mask-image: linear-gradient(#000 calc(100% - var(--u)*34), transparent); } .pv-rows.above { -webkit-mask-image: linear-gradient(transparent, #000 calc(var(--u)*40), #000 calc(100% - var(--u)*34), transparent); mask-image: linear-gradient(transparent, #000 calc(var(--u)*40), #000 calc(100% - var(--u)*34), transparent); } /* the row that is cut by an edge fades instead */
.pv-rows::-webkit-scrollbar, .pv-paper::-webkit-scrollbar, .pv-bank::-webkit-scrollbar, .pv-body::-webkit-scrollbar, .pv-receipt::-webkit-scrollbar { display: none; }
.pv-head { white-space: nowrap; gap: 16u; display: flex; align-items: baseline; justify-content: space-between; padding: 24u 14u 7u; border-bottom: var(--hairline) solid var(--hair); font: 500 21u/1 'FOC Cond', sans-serif; letter-spacing: .15em; text-transform: uppercase; color: var(--gold); }
.pv-head:first-child { padding-top: 6u; }
.foc-priv[data-tab=line] .pv-head:first-child { flex-wrap: wrap; row-gap: 4u; }
.pv-head b { font-weight: 600; color: var(--dim); letter-spacing: .08em; }
.pv-row { position: relative; display: flex; align-items: center; min-height: 60u; padding: 9u 14u 8u 18u; border-bottom: var(--hairline) solid var(--faint); cursor: pointer; }
.pv-row .k { flex: 1; min-width: 0; font: 600 31u/1.06 'FOC Cond', sans-serif; letter-spacing: .01em; color: var(--ink); }
.pv-row .k small { display: block; margin-top: 3u; font: 400 21u/1.15 'FOC Text', sans-serif; letter-spacing: 0; color: rgba(255,252,234,.74); }
.pv-row .m { flex: none; margin-right: 16u; }
.pv-row .v { display: flex; align-items: center; gap: 8u; padding-left: 12u; font: 600 26u/1 'FOC Cond', sans-serif; letter-spacing: .02em; white-space: nowrap; text-align: right; } .pv-row .v:empty { display: none; }
.pv-row .v i { font-style: normal; font-weight: 500; color: var(--dim); margin-right: 8u; }
.pv-row .v i.bad { color: #ff9a62; }
.pv-row .v b.used { color: var(--good); } .pv-row .v b.dim { color: var(--dim); font-weight: 500; }
.pv-row.mild:not(.is-focus) .k, .pv-row.mild .v { color: var(--dim); }
.pv-row.on .v { color: var(--sig); }
.pv-row.big { min-height: 80u; } .pv-row.big .k { font: 600 39u/1 'FOC Cond', sans-serif; letter-spacing: .02em; text-transform: uppercase; } .pv-row.big .k small { text-transform: none; letter-spacing: 0; margin-top: 7u; }
/* a row whose value is turned: the weekend, the counter */ .pv-row.date .k { text-transform: uppercase; letter-spacing: .09em; font-size: 24u; color: var(--gold); }
/* a finger needs more room than an arrow */ .foc-priv .chev { position: relative; } .foc-priv .chev::after { content: ''; position: absolute; inset: -9u -5u; }
.foc-priv .chev { width: 40u; height: 40u; display: grid; place-items: center; color: var(--sig); font: 600 36u/1 'FOC Cond', sans-serif; pointer-events: auto; opacity: .45; }
.pv-row .chev:last-child { margin-right: -8u; } .pv-row.is-focus .chev, .bid .chev, .foc-priv .chev:hover { opacity: 1; } .foc-priv .chev .foc-ico { width: 22u; height: 22u; }
/* The marker is a full yellow field, on every page: a row, or a button on the card. There is only one of them */
.foc-priv:not(.inside) .pv-row.is-focus { background: var(--sig); border-color: transparent; } .foc-priv:not(.inside) .pv-row.is-focus :is(.k, .v, .v b:not(.pv-class), .v i, .v .pv-star, .v .pv-tick, .chev) { color: #14110a; } .foc-priv:not(.inside) .pv-row.is-focus :is(.k small, .v i) { color: #46340b; } .foc-priv:not(.inside) .pv-row.is-focus :is(.v i.bad, .v .sig) { color: #8c1c0e; }
/* it has gone over to the card: the row is still to be found, and the card has the bright edge */ .foc-priv.inside .pv-row.is-focus { background: rgba(255,184,0,.17); box-shadow: inset 7u 0 0 rgba(255,184,0,.6); } .foc-priv.inside .pv-row.is-focus .chev { opacity: .45; }
.pv-pips { display: inline-flex; gap: 6u; margin-right: 18u; vertical-align: -1u; } .pv-pips i { width: 17u; height: 17u; margin: 0 !important; border: max(1px, 2u) solid rgba(243,240,232,.5); } .pv-pips i.on { background: var(--sig); border-color: var(--sig); }
.pv-card { position: absolute; left: var(--by); top: 0; width: 620u; max-height: 100%; display: flex; flex-direction: column; padding: 24u 26u 26u; background: rgba(9,11,12,.86); border-top: 5u solid var(--hair); pointer-events: auto; } .foc-priv.inside .pv-card { border-color: var(--sig); }
.pv-card.empty { display: none; }
.pv-body { min-height: 0; overflow-y: auto; touch-action: pan-y; scrollbar-width: none; font-size: 25u; line-height: 1.32; }
.pv-card.long .pv-body { -webkit-mask-image: linear-gradient(#000 calc(100% - var(--u)*44), transparent); mask-image: linear-gradient(#000 calc(100% - var(--u)*44), transparent); padding-bottom: 44u; }
.pv-body > * + * { margin-top: 13u; } .pv-body .dim { color: var(--dim); font-size: 23u; } .pv-body .sig { color: var(--sig); }
.pv-title b { display: block; font: 600 42u/1 'FOC Cond', sans-serif; letter-spacing: .015em; } .pv-title small { display: block; margin-top: 7u; color: var(--dim); font-size: 23u; }
.foc-priv .quote { font: italic 400 26u/1.3 Georgia, 'Times New Roman', serif; color: #f4e3b5; }
.pv-star { color: var(--sig); } .pv-star .foc-ico, .fine .foc-ico { width: 26u; height: 26u; } .pv-body .fine { display: flex; align-items: center; gap: 10u; color: var(--sig); font-size: 24u; margin-top: 6u; }
.foc-priv .want { font: 600 30u/1.15 'FOC Cond', sans-serif; letter-spacing: .02em; color: var(--sig); }
.pv-buttons { flex: none; display: flex; flex-wrap: wrap; gap: 12u; margin-top: 20u; } .pv-buttons:empty { display: none; }
.pv-press { max-width: 100%; padding: 11u 20u 10u; border: max(1.5px, 2u) solid var(--hair); font: 600 26u/1.15 'FOC Cond', sans-serif; letter-spacing: .04em; pointer-events: auto; transition: background .15s, color .15s; }
.pv-press:hover, .pv-press.is-focus { background: var(--sig); border-color: var(--sig); color: #14110a; }
/* OK in the list presses this one from there */ .pv-card.direct .pv-press:not(:hover, .armed) { border-color: var(--sig); color: var(--sig); }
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
.pv-paper { position: absolute; left: var(--by); top: 0; bottom: 0; width: 700u; padding: 14u 24u 14u; overflow-y: auto; touch-action: pan-y; scrollbar-width: none; pointer-events: auto; color: var(--print); background: var(--paper) linear-gradient(100deg, rgba(120,95,50,.13), rgba(255,255,255,.14) 22%, rgba(120,95,50,.05) 49.7%, rgba(80,60,30,.2) 50%, rgba(255,255,255,.12) 52%, rgba(120,95,50,.12)); font-family: Georgia, 'Times New Roman', 'Liberation Serif', serif; box-shadow: 0 10u 50u rgba(0,0,0,.5); }
.pv-paper .mast { display: flex; align-items: baseline; justify-content: space-between; border-bottom: 4u double var(--print); padding-bottom: 8u; } .pv-paper .mast { white-space: nowrap; } .pv-paper .mast b { font-size: 29u; line-height: 1; letter-spacing: -.01em; } .pv-paper .mast small { font-size: 16u; font-style: italic; }
.pv-paper .news { padding: 5u 0 6u; font-size: 20u; font-style: italic; text-align: center; border-bottom: var(--hairline) solid rgba(31,28,24,.5); }
.pv-paper .ads { display: grid; grid-template-columns: 1fr 1fr; column-gap: 30u; position: relative; } .pv-paper .ads::before { content: ''; position: absolute; left: 50%; top: 14u; bottom: 10u; width: var(--hairline); background: rgba(31,28,24,.4); }
.pv-paper .ad { position: relative; padding: 13u 10u 10u; border-bottom: var(--hairline) solid rgba(31,28,24,.4); cursor: pointer; display: flex; flex-direction: column; min-height: 168u; }
.pv-paper h4 { font: 700 26u/1 Georgia, 'Times New Roman', serif; letter-spacing: -.01em; text-transform: uppercase; } .pv-paper .facts { margin-top: 3u; font-size: 20u; } .pv-paper .ad p { flex: 1; margin: 5u 0; font-size: 21u; line-height: 1.2; }
.pv-paper .foot { display: flex; justify-content: space-between; align-items: baseline; font-size: 20u; font-style: italic; } .pv-paper .foot b { font: 700 31u/1 Georgia, serif; }
.pv-paper .ad.gone > :not(.stamp):not(.ring) { opacity: .38; } .pv-paper .stamp { position: absolute; left: 50%; top: 44%; transform: translate(-50%, -50%) rotate(-9deg); padding: 6u 18u 4u; border: 4u solid var(--pencil); color: var(--pencil); font: 700 38u/1 'FOC Cond', sans-serif; letter-spacing: .12em; text-transform: uppercase; opacity: .85; }
.pv-paper .ring { position: absolute; left: -10u; right: -10u; top: 0; bottom: 0; width: calc(100% + var(--u)*20); height: 100%; opacity: 0; pointer-events: none; } .pv-paper .ring path { fill: none; stroke: var(--pencil); stroke-width: max(2px, 4u); stroke-linecap: round; stroke-dasharray: 2200; stroke-dashoffset: 2200; } .pv-paper .ad.is-focus .ring { opacity: .9; } .pv-paper .ad.is-focus .ring path { stroke-dashoffset: 0; transition: stroke-dashoffset .5s ease-out; }
.pv-paper .box { margin-top: 11u; padding: 7u 14u; border: max(1.5px, 2u) solid var(--print); font-size: 21u; line-height: 1.3; }
.pv-paperpage .pv-card { left: auto; right: 0; width: 508u; }
.pv-card .jobs > div { display: grid; grid-template-columns: 1fr auto 84u; column-gap: 14u; padding: 6u 0; border-bottom: var(--hairline) solid var(--faint); } .pv-card .jobs i { font-style: normal; color: #ff9a62; } .pv-card .jobs b { font: 600 26u/1.2 'FOC Cond', sans-serif; text-align: right; } .pv-card .jobs small { grid-column: 1 / 4; color: var(--dim); font-size: 21u; }
.pv-card .bid { display: flex; align-items: center; justify-content: center; gap: 26u; } .pv-card .bid b { min-width: 200u; text-align: center; font: 700 70u/1 'FOC Cond', sans-serif; } .pv-card .bid .chev { width: 64u; height: 64u; font-size: 56u; }

/* starting over: the buttons are in the corner where nothing else ever is */
.pv-bill { left: 0; width: 900u; bottom: auto; max-height: 100%; } .pv-overpage .pv-card { left: auto; right: 0; } .pv-bill .mast b { font-size: 42u; } .pv-bill .lot { display: grid; grid-template-columns: 90u 1fr auto; gap: 16u; align-items: baseline; padding: 11u 4u 10u; border-bottom: var(--hairline) solid rgba(31,28,24,.4); font-size: 25u; line-height: 1.2; } .pv-bill .lot small { font-size: 20u; font-style: italic; } .pv-bill .lot b { font: 700 27u/1.1 Georgia, serif; text-align: right; }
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
.pv-bank { position: absolute; left: var(--by); top: 0; bottom: 0; width: 1010u; padding: 22u 34u 26u; overflow-y: auto; touch-action: pan-y; scrollbar-width: none; pointer-events: auto; color: #20262c; background: #e4ebe6; box-shadow: 0 10u 50u rgba(0,0,0,.5); font-size: 24u; line-height: 1.25; }
.pv-bank .mast { display: flex; justify-content: space-between; align-items: baseline; padding-bottom: 12u; border-bottom: 3u solid #2c5a4a; color: #2c5a4a; } .pv-bank .mast b { font: 600 36u/1 'FOC Cond', sans-serif; letter-spacing: .02em; } .pv-bank .mast small { font-size: 22u; }
.pv-bank .line { display: grid; grid-template-columns: 120u 1fr 140u 140u; gap: 14u; padding: 7u 0; } .pv-bank .part { margin: 0 -14u; padding: 0 14u; border-top: var(--hairline) solid rgba(32,38,44,.28); } .pv-bank .part.on { background: #fff8da; box-shadow: inset 6u 0 0 var(--sig); } .pv-bank .pv-facts { margin: 0 0 12u 134u; } .pv-bank .pv-facts dt { color: inherit; } .pv-bank .pv-facts :is(dt, dd) { border-color: rgba(32,38,44,.18); } .pv-bank .w { color: #5d6b66; } .pv-bank .n { text-align: right; font: 600 25u/1.2 'FOC Cond', sans-serif; } .pv-bank .in { color: #1b7a3c; } .pv-bank .end { margin-top: 18u; text-align: center; color: #5d6b66; font-style: italic; }

/* the service park */
.pv-clock { position: absolute; left: var(--by); right: 0; top: 0; display: flex; align-items: center; gap: 30u; height: 86u; }
.pv-clock .left { display: flex; align-items: baseline; gap: 12u; } .pv-clock .left b { font: 700 92u/.9 'FOC Cond', sans-serif; min-width: 82u; text-align: right; } .pv-clock .left small { font-size: 24u; color: var(--dim); } .pv-clock .late b, .pv-clock .cost.late { color: var(--bad); }
.pv-clock .boxes { flex: 1; display: flex; gap: 5u; height: 46u; } .pv-clock .boxes i { flex: 1; border: max(1.5px, 2u) solid rgba(243,240,232,.6); } .pv-clock .boxes i.over { border-color: rgba(255,90,74,.5); } .pv-clock .boxes i.edge { margin-left: 12u; } .pv-clock .boxes i.gone { background: rgba(243,240,232,.62); } .pv-clock .boxes i.over.gone { background: var(--bad); border-color: var(--bad); }
.pv-clock .boxes i.back { background: #50c593; } .pv-clock .boxes i.plan { background: var(--sig); border-color: var(--sig); animation: pv-think 1s ease-in-out infinite alternate; } .pv-clock .boxes i.plan.over { background: #ff7a4a; } @keyframes pv-think { to { opacity: .45; } }
.pv-clock .cost { width: 250u; text-align: right; font-size: 23u; color: var(--dim); }
.pv-next { position: absolute; left: var(--by); right: 0; top: 92u; font-size: 24u; line-height: 1.2; } .pv-next b { font-weight: 500; color: var(--sig); } .pv-next span { color: var(--dim); }
/* Dust Run, four stages down each side */
.pv-journey { display: grid; grid-template-rows: repeat(4,auto); grid-auto-flow: column; grid-auto-columns: minmax(0,1fr); column-gap: 24u; font: 500 24u/1.25 'FOC Cond',sans-serif; }
.pv-journey li { display: flex; gap: 10u; align-items: baseline; padding: 3u 0; border-bottom: var(--hairline) solid var(--faint); }
.pv-journey span, .pv-journey small { color: var(--dim); font-size: 21u; }
.pv-journey b { flex: 1; font-weight: 500; }
.pv-journey .past { color: var(--dim); } .pv-journey .here, .pv-journey .here span { color: var(--sig); }
.foc.compact .pv-card:has(.pv-journey), .foc.compact .pv-service .pv-card { width: min(620u, calc(100% - var(--by))); }
.foc.compact .pv-journey { font-size: 22u; column-gap: 16u; } .foc.compact .pv-journey li { gap: 6u; } .foc.compact .pv-journey small { font-size: 18u; }
.pv-weeks .sheet:has(.raid, span:nth-of-type(5)) span { font: 600 22u/1 'FOC Cond',sans-serif; flex: 1; }
.foc.compact .pv-weeks .sheet:has(.raid, span:nth-of-type(5)) span { font-size: 17u; }
/* the wall calendar: four sheets, the one that is chosen in front */
.pv-weeks { position: absolute; left: var(--by); right: 0; top: 0; height: 158u; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16u; pointer-events: auto; }
.pv-weeks .sheet { display: flex; flex-direction: column; align-items: stretch; gap: 0; padding: 0 16u 4u; text-align: left; position: relative; color: #3a352e; background: #a39c8c; border: 0; border-radius: 4u; cursor: pointer; font: 500 23u/1.12 'FOC Text', sans-serif; overflow: hidden; } .pv-weeks .sheet.is-on { color: #2a2622; background: #f3ecdb; box-shadow: 0 0 0 4u var(--ink); }
.pv-weeks .top { display: flex; align-items: baseline; justify-content: space-between; gap: 10u; margin: 0 -16u 5u; padding: 6u 16u; background: #7d3026; color: #f0e2cf; } .pv-weeks .is-on .top { background: #a8392c; color: #fff6e6; } .pv-weeks .top b { font: 700 30u/1 'FOC Cond', sans-serif; } .pv-weeks .top small { font-size: 20u; }
.pv-weeks span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .pv-weeks span::before { content: ''; display: inline-block; width: 13u; height: 13u; margin-right: 10u; border-radius: 50%; background: #8d8676; } .pv-weeks .rally { font-weight: 700; } .pv-weeks .rally::before { background: #d9641f; } .pv-weeks .cross { font-weight: 700; } .pv-weeks .cross::before { background: #7a45c9; } .pv-weeks .sheet i { position: absolute; right: 16u; bottom: 7u; font-style: normal; font-size: 20u; color: #a8392c; }
.pv-calendar .pv-card { top: 174u; width: 700u; } .pv-calendar .pv-card { max-height: calc(100% - var(--u)*170); padding: 13u 24u 15u; } /* this card has the most to say, and OK goes straight on where all of it can be seen */ .foc:not(.compact) .pv-calendar .pv-body { line-height: 1.26; } .foc:not(.compact) .pv-calendar .pv-body > * + * { margin-top: 8u; } .foc:not(.compact) .pv-calendar .pv-roads li { padding: 2u 0; } .pv-calendar .pv-buttons { margin-top: 13u; }
.pv-service .pv-card { top: 162u; } .pv-service .pv-card { max-height: calc(100% - var(--u)*162); }

/* after a drive */
.foc-pres .main { position: absolute; left: 0; top: 104u; width: 1080u; } .foc-pres .main > .t { font: 700 150u/.95 'FOC Cond', sans-serif; margin-top: 14u; } .foc-pres .main > .t small { font-size: 52u; font-weight: 600; margin-left: 20u; color: var(--dim); }
.foc-pres .sub { font: 500 34u/1.2 'FOC Cond', sans-serif; letter-spacing: .03em; color: var(--dim); } .foc-pres .words { margin-top: 26u; font-size: 29u; max-width: 860u; } .foc-pres .open { color: var(--sig); } .foc-pres .full .foc-trow { height: 43u; } .foc-pres .full .words { margin-top: 18u; } .foc-pres .rows { margin-top: 22u; width: 820u; }
.foc-pres .foc-trow small { margin-left: 16u; font: italic 400 21u/1 Georgia, serif; color: var(--dim); text-transform: none; letter-spacing: 0; }
.foc-pres .foc-stamp { position: absolute; right: 40u; top: 60u; } .foc-pres .foc-stamp.bad { color: #ff9a62; border-color: #ff9a62; }
.foc-pres .cones { display: grid; grid-template-columns: repeat(12, 34u); gap: 12u 16u; margin-top: 30u; } .foc-pres .cones i { width: 0; height: 0; border: 15u solid transparent; border-top: 34u solid #d9a05b; border-bottom: 0; position: relative; margin-top: 18u; } .foc-pres .cones i::before { content: ''; position: absolute; left: -16u; top: -52u; width: 32u; height: 26u; border-radius: 50% 50% 20% 20%; background: #f6d9e0; } .foc-pres .cones i.soft::before { height: 14u; top: -41u; background: #d9b9a0; } .foc-pres .cones i.gone { opacity: .22; transform: rotate(150deg); }
.pv-receipt { position: absolute; right: 30u; top: 92u; width: 470u; max-height: calc(100% - var(--u)*190); overflow-y: auto; touch-action: pan-y; scrollbar-width: none; pointer-events: auto; padding: 26u 28u 34u; background: #f4f1e6; color: #22211e; font: 400 23u/1.25 'Courier New', 'Liberation Mono', monospace; box-shadow: 0 16u 60u rgba(0,0,0,.55); transform-origin: top right; clip-path: polygon(0 0, 100% 0, 100% calc(100% - var(--u)*10), 96% 100%, 92% calc(100% - var(--u)*10), 88% 100%, 84% calc(100% - var(--u)*10), 80% 100%, 76% calc(100% - var(--u)*10), 72% 100%, 68% calc(100% - var(--u)*10), 64% 100%, 60% calc(100% - var(--u)*10), 56% 100%, 52% calc(100% - var(--u)*10), 48% 100%, 44% calc(100% - var(--u)*10), 40% 100%, 36% calc(100% - var(--u)*10), 32% 100%, 28% calc(100% - var(--u)*10), 24% 100%, 20% calc(100% - var(--u)*10), 16% 100%, 12% calc(100% - var(--u)*10), 8% 100%, 4% calc(100% - var(--u)*10), 0 100%); }
.pv-receipt .l.tyres { flex-direction: column; gap: 0; }
.pv-receipt .top { text-align: center; padding-bottom: 12u; } .pv-receipt .top b { display: block; font-size: 28u; } .pv-receipt .top small { font-size: 20u; } .pv-receipt .l { display: flex; justify-content: space-between; gap: 14u; padding: 4u 0; } .pv-receipt .l small { display: block; font-size: 19u; opacity: .66; } .pv-receipt .l b { white-space: nowrap; } .pv-receipt .sum { font-weight: 700; font-size: 26u; } .pv-receipt .rule { margin-top: 8u; padding: 8u 0 5u; border-top: max(1.5px, 2u) dashed rgba(34,33,30,.5); font-size: 20u; } .pv-receipt .end { margin-top: 14u; text-align: center; font-size: 20u; }

/* small screens */
.foc.compact .foc-priv { --list: 324u; --by: 340u; } .foc.compact .pv-tabs { top: 50u; gap: 2u; margin: 0; } .foc.compact .foc-priv .pv-tabs .foc-tab { font-size: 27u; padding: 6u 11u 4u; letter-spacing: .02em; } .foc.compact .pv-tabs .foc-tab::after { content: ''; position: absolute; inset: -12u 0 -10u; } .foc.compact .pv-tabs .foc-tab.first { margin-left: 21u; } .foc.compact .pv-tabs .foc-tab.first::before { left: -12u; } .foc.compact .foc-priv .pv-money { font-size: 32u; }
.foc.compact .pv-holder { top: 106u; bottom: 62u; } .foc.compact .foc-priv.alone .pv-holder { top: 54u; }
.foc.compact .pv-card { width: 480u; padding: 14u 20u 16u; } .foc.compact .pv-row { min-height: 48u; padding: 7u 8u 6u 13u; } .foc.compact .pv-row .k { font-size: 25u; } .foc.compact .pv-row .k small { font-size: 19u; } .foc.compact .pv-row .v { font-size: 21u; padding-left: 7u; gap: 3u; } .foc.compact .pv-row.date .k { font-size: 20u; } .foc.compact .pv-row .m { margin-right: 10u; } .foc.compact .foc-priv .pv-row .chev { width: 32u; } .foc.compact .pv-row.big { min-height: 60u; } .foc.compact .pv-row.big .k { font-size: 30u; }
.foc.compact .pv-head { letter-spacing: .08em; font-size: 18u; padding: 14u 8u 5u 10u; } .foc.compact .pv-title b { font-size: 34u; } .foc.compact .pv-title small { margin-top: 3u; } .foc.compact .pv-body { font-size: 22u; line-height: 1.25; } .foc.compact .pv-body .quote { font-size: 23u; line-height: 1.2; } .foc.compact .pv-facts .same { display: none; } .foc.compact .pv-facts dt, .foc.compact .pv-facts dd { padding: 1u 0; font-size: 22u; } .foc.compact .pv-gain b { font-size: 26u; } .foc.compact .pv-beside { font-size: 21u; gap: 0 18u; } .foc.compact .pv-beside b { font-size: 23u; } .foc.compact .pv-beside small { font-size: 19u; } .foc.compact .pv-roads li { padding: 1u 0; font-size: 22u; } .foc.compact .pv-prizes { font-size: 23u; gap: 1u 10u; } .foc.compact .pv-checks { font-size: 21u; gap: 2u 10u; } .foc.compact .pv-card .jobs small { display: none; } .foc.compact .pv-card .jobs > div { padding: 3u 0; } .foc.compact .foc-priv .want { font-size: 27u; } .foc.compact .pv-body > * + * { margin-top: 8u; } .foc.compact .pv-buttons { margin-top: 10u; gap: 10u; } .foc.compact .pv-press { padding: 11u 16u 10u; font-size: 25u; }
.foc.compact .pv-paper { width: 440u; padding: 12u 18u 18u; } .foc.compact .pv-paper .mast b { font-size: 21u; } .foc.compact .pv-paper .mast small { font-size: 13u; } .foc.compact .pv-paper .ads { grid-template-columns: 1fr; } .foc.compact .pv-paper .ads::before { display: none; } .foc.compact .pv-paper .ad { min-height: 150u; padding: 12u 8u 10u; } .foc.compact .pv-paper h4 { font-size: 25u; } .foc.compact .pv-paper .ad p { font-size: 22u; } .foc.compact .pv-paperpage .pv-card { width: 426u; padding: 14u 18u 14u; }
.foc.compact .pv-bill { width: 660u; } .foc.compact .pv-bill .lot { grid-template-columns: 66u 1fr auto; padding: 5u 2u; font-size: 22u; } .foc.compact .pv-bill .lot small { font-size: 18u; } .foc.compact .pv-bill .lot b { font-size: 23u; } .foc.compact .pv-bill .box { margin-top: 8u; padding: 6u 12u; }
.foc.compact .pv-bank { width: 860u; padding: 14u 24u 18u; } .foc.compact .pv-bank .line { grid-template-columns: 96u 1fr 110u 110u; }
.foc.compact .pv-weeks { height: 122u; gap: 12u; } .foc.compact .pv-weeks .sheet { font-size: 20u; gap: 0; padding: 0 12u 4u; } .foc.compact .pv-weeks .top { margin: 0 -12u 2u; padding: 3u 12u; } .foc.compact .pv-weeks .top b { font-size: 24u; } .foc.compact .pv-weeks .top small { font-size: 18u; } .foc.compact .pv-weeks .sheet i { display: none; } .foc.compact .pv-calendar .pv-card { top: 130u; width: 620u; } .foc.compact .pv-calendar .pv-card { max-height: calc(100% - var(--u)*130); padding: 8u 18u 10u; }
.foc.compact .pv-clock { height: 58u; gap: 20u; } .foc.compact .pv-clock .left b { font-size: 62u; min-width: 58u; } .foc.compact .pv-clock .boxes { height: 34u; gap: 4u; } .foc.compact .pv-next { top: 60u; font-size: 19u; } .foc.compact .pv-service .pv-card { top: 112u; max-height: calc(100% - var(--u)*112); }
.foc.compact .foc-pres .main { top: 54u; width: 680u; } .foc.compact .foc-pres .main > .t { font-size: 84u; margin-top: 4u; } .foc.compact .foc-pres .main > .t small { font-size: 34u; } .foc.compact .foc-pres .foc-prompts { display: none; } .foc.compact .foc-pres .foc-trow { height: 34u; font-size: 23u; } .foc.compact .foc-pres .foc-trow .t, .foc.compact .foc-pres .foc-trow .d { font-size: 25u; } .foc.compact .foc-pres .long .l:not(.sum,.tyres) small { display: none; } .foc.compact .foc-pres .long .l { padding: 1u 0; } .foc.compact .foc-pres .long .rule { margin: 5u 0; padding-top: 5u; } .foc.compact .foc-pres .long .end { display: none; } .foc.compact .foc-pres .long .top { padding-bottom: 5u; } .foc.compact .foc-pres .sub { font-size: 27u; } .foc.compact .foc-pres .words { font-size: 24u; margin-top: 14u; } .foc.compact .foc-pres .full .foc-trow { height: 27u; font-size: 21u; } .foc.compact .foc-pres .full .foc-trow .t, .foc.compact .foc-pres .full .foc-trow .d { font-size: 22u; } .foc.compact .foc-pres .full .words { margin-top: 7u; font-size: 23u; line-height: 1.12; } .foc.compact .foc-pres .rows { width: 660u; margin-top: 8u; } .foc.compact .pv-receipt { width: 430u; top: 46u; right: 0; max-height: calc(100% - var(--u)*60); padding: 12u 22u 24u; font-size: 21u; } .foc.compact .foc-pres .foc-stamp { right: 0; top: 34u; } .foc.compact .foc-pres .cones { gap: 8u 12u; margin-top: 14u; }
` + CROSSBAR_CSS + MAP_CSS + DEALER_CSS + TUNER_CSS + CABINET_CSS + PROGRAMME_CSS;
