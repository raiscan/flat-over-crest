/** The dealers. Browse with two axes. The book opens on the same car, with its condition, paint chart and bill. */
import { CAR_SPEC } from '../../contracts.ts';
import { LANE } from '../../game/privateer.ts';
import { ROOM, lineOf, type PrivateCar } from '../../shared/privateer/cars.ts';
import { CLASSES, NEED, checks } from '../../shared/privateer/events.ts';
import { FAULTS, TROUBLE, WEAR_WORD, canHave } from '../../shared/privateer/faults.ts';
import { MAKERS, carsOf, crest, makerOf, type Maker } from '../../shared/privateer/makers.ts';
import { mileage, GROUNDS, mile, called, cost, ill, nameOf, troubles, type Motor } from '../../shared/privateer/motor.ts';
import { COLOURS, colourOf, shownIn } from '../../shared/privateer/paint.ts';
import { COVER, EXCESS, dealer, forecourt, listPrice, quote, rebuilt, type Offer } from '../../shared/privateer/paper.ts';
import { groupOf } from '../../shared/privateer/parts.ts';
import type { PromptDef } from '../core.ts';
import { Crossbar, type Shelf } from '../crossbar.ts';
import { css } from '../css.ts';
import { carPhoto } from '../cups.ts';
import { add, clear, h, s, toggle, type Child } from '../dom.ts';
import type { NavInput } from '../types.ts';
import { capital, leaf, listed, long, pounds, type Page, type Shell } from './kit.ts';

const button = (cls: string, act: () => void, ...kids: Child[]) => {
  const b = h('button', cls, ...kids); b.type = 'button'; b.addEventListener('click', act); return b;
};
const figure = (what: string, value: string, cls = '') => h('div', 'dl-figure ' + cls, h('span', '', what), h('b', '', value));
const kind = (o: Offer) => o.used ? 'Second-hand' : rebuilt(o.motor.id) ? 'Works rebuild' : 'New';
const speak = (m: Maker, n: number) => h('div', 'dl-said', `“${m.says[n]}”`, h('b', '', m.seller));
const key = () => s('svg', { viewBox: '0 0 120 72', 'aria-hidden': 'true', class: 'dl-key' },
  s('path', { fill: 'currentColor', 'fill-rule': 'evenodd', d: 'M33 9a27 27 0 1 0 25 37h14v10h10V46h6v6h9V42h10l10-9-8-7H58A27 27 0 0 0 33 9ZM15 36a8 8 0 1 1 16 0a8 8 0 1 1-16 0M61 31H106V35H61Z' }));

type Sheet = 'ticket' | 'book' | 'paint' | 'compare' | 'trial' | 'bill' | 'keys';

export class DealerPage implements Page {
  readonly el: HTMLElement;
  private bar: Crossbar; private counter = h('div', 'dl-counter'); private card = h('div', 'dl-ticket');
  private body = h('div', 'dl-copy'); private choices = h('div', 'dl-choices'); private glass = h('div', 'dl-glass');
  private opening?: string; private makers: string[] = []; private index = h('span', '');
  private count = h('div', 'dl-count', button('', () => this.nav('up'), '↑'), this.index, button('', () => this.nav('down'), '↓'));
  private more = button('dl-more', () => this.read(this.atEnd ? -1 : 1));
  /** The loan car comes back to its own ticket, still in the colour we tried. */ out = false;
  private photos = new Map<PrivateCar, HTMLElement>(); private stock = new Map<PrivateCar, Offer>();
  private used = false; private sheet: Sheet = 'ticket'; private colours = new Map<PrivateCar, number>();
  private exchange = -1; private sure = false; private offer!: Offer;
  constructor(private sh: Shell) {
    this.bar = new Crossbar(sh.ctx, { focus: (s, tile) => {
      if (tile && (!this.opening || this.opening === s.id)) this.see(this.stock.get(tile.id as PrivateCar)!);
    }, ok: () => this.accept() });
    this.el = h('div', 'pv-page pv-dealerpage', this.bar.el, this.counter, this.count, this.glass, this.card, this.choices);
    this.body.addEventListener('scroll', () => this.edge());
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.edge()).observe(this.body);
    for (const used of [false, true]) this.counter.appendChild(button('', () => this.switch(used), used ? 'Second-hand' : 'New'));
  }
  /** The shoulder buttons belong to the two counters throughout a visit. */
  get deep(): boolean { return true; }
  private get m(): Motor { return this.offer.motor; }
  private get maker(): Maker { return makerOf(this.m.id)!; }
  private get old(): Motor | undefined { return this.sh.book.motors[this.exchange]; }
  private get paintable(): boolean { return !this.used && CAR_SPEC[this.m.id].paint === 'colours'; }
  private get gone(): boolean { return this.sh.book.gone(this.offer); }
  private get due(): number { return this.offer.price - (this.old ? dealer(this.old) : 0); }
  private get shade(): number { return this.colours.get(this.m.id) ?? shownIn(this.m.id); }
  private photo(id: PrivateCar): HTMLElement {
    let photo = this.photos.get(id);
    if (!photo) { photo = h('div', 'dl-photo'); carPhoto(id, photo); this.photos.set(id, photo); }
    return photo;
  }
  private ticket(id: PrivateCar): Offer {
    const { seed, week } = this.sh.book;
    return quote(id, this.used, seed, week, COLOURS[this.colours.get(id) ?? shownIn(id)]![0])!;
  }
  private shelves(): Shelf[] {
    const { book } = this.sh; this.stock.clear();
    return MAKERS.map(m => {
      const ids = this.used ? forecourt(m, book.seed, book.week) : carsOf(m);
      return { id: m.name, name: m.name, from: book.motor?.id, mark: crest(m), tiles: ids.map(id => {
        const o = this.ticket(id); this.stock.set(id, o);
        return { id, name: CAR_SPEC[id].name, note: this.used ? `${o.motor.year} · ${mileage(o.motor, this.sh.ctx.settings().units)}` : kind(o),
          mark: book.gone(o) ? 'Sold' : pounds(o.price), face: () => this.photo(id) };
      }) };
    }).filter(s => s.tiles.length);
  }
  enter(row?: string): void {
    this.out = false; this.sheet = 'ticket'; this.sure = false; this.exchange = -1;
    const shelves = this.shelves(); this.makers = shelves.map(s => s.id); this.opening = shelves.find(s => s.id === row)?.id;
    this.bar.set(shelves); if (this.opening && this.opening !== this.bar.shelf?.id) this.bar.go(this.opening);
    this.opening = undefined;
  }
  private switch(used: boolean): void {
    if (used === this.used || this.sheet === 'keys') return;
    this.used = used; this.sh.ctx.host.sound('move'); this.enter();
  }
  private see(o: Offer): void {
    this.offer = o; this.sheet = 'ticket'; this.exchange = -1; this.sure = false;
    const m = this.m, maker = this.maker;
    this.el.style.setProperty('--dl-ink', maker.ink); this.el.style.setProperty('--dl-light', maker.light);
    this.glass.replaceChildren(crest(maker), h('b', '', nameOf(m.id)), h('span', '', 'Coming round to the front'));
    toggle(this.glass, 'here', false);
    this.display();
    this.render();
  }
  private display(): void {
    const m = this.m, tiles = this.bar.shelf!.tiles, row = tiles.length > 2 ? tiles.map(t => t.id as PrivateCar) : [...this.stock.keys()];
    const n = row.length, at = row.indexOf(m.id);
    const neighbours = n > 1 ? [...new Set([row[(at + 1) % n]!, row[(at + n - 1) % n]!])] : [];
    this.sh.ctx.host.privateer.show(m, ok => {
      if (this.m !== m) return;
      toggle(this.glass, 'here', ok);
      if (!ok) this.glass.lastChild!.textContent = 'The car is still at the works';
    }, neighbours);
  }
  private open(sheet: Sheet): void {
    this.sheet = sheet; this.sure = false;
    if (sheet !== 'bill') this.exchange = -1;
    this.render();
  }
  private choose(sheet: Sheet): void { if (this.sheet !== sheet) { this.sh.ctx.host.sound('move'); this.open(sheet); } }
  private get pages(): [Sheet, string][] {
    const pages: [Sheet, string][] = [['book', 'The particulars']];
    if (this.paintable) pages.push(['paint', 'Paint']);
    if (this.sh.book.motor) pages.push(['compare', 'Compare']);
    if (!this.gone) {
      if (!this.sh.book.noPicture) pages.push(['trial', 'Test drive']);
      pages.push(['bill', 'Buy']);
    }
    return pages;
  }
  private render(): void {
    const { sheet, offer: o, m } = this, browsing = sheet === 'ticket', keys = sheet === 'keys';
    this.el.dataset.sheet = sheet; this.bar.el.inert = !browsing;
    Array.from(this.counter.children).forEach((b, i) => { toggle(b as HTMLElement, 'on', !!i === this.used); b.setAttribute('aria-pressed', String(!!i === this.used)); });
    this.counter.inert = keys; this.count.inert = !browsing;
    this.index.textContent = `${this.makers.indexOf(this.maker.name) + 1} of ${this.makers.length} makers`;
    clear(this.card); clear(this.choices); clear(this.body);
    const sign = h('div', 'dl-head', h('span', '', `${this.maker.name}   /   ${this.maker.since}`), h('b', '', keys ? 'Yours' : kind(o)));
    this.card.append(sign, h('div', 'dl-model', h('b', '', CAR_SPEC[m.id].name), h('strong', '', this.gone && !keys ? 'Sold' : pounds(o.price))), this.body);
    if (keys) this.handover();
    else if (browsing) this.front();
    else {
      for (const [id, label] of this.pages) this.choices.appendChild(button(sheet === id ? 'on' : '', () => this.choose(id), label));
      if (sheet === 'book') this.book(); else if (sheet === 'compare') this.compare(); else if (sheet === 'paint') this.paint(); else if (sheet === 'trial') this.trial(); else this.bill();
    }
    if (sheet === 'book' || sheet === 'compare') this.card.appendChild(this.more);
    this.body.scrollTop = 0; this.edge(); this.sh.changed();
  }
  private get atEnd(): boolean { const b = this.body; return b.scrollTop + b.clientHeight >= b.scrollHeight - 1; }
  /** The last thing on a page is a whole line. Keep the ordinary scrollbar, wheel and touch pan. */
  private edge(): void {
    const b = this.body; b.style.clipPath = '';
    if (this.sheet === 'ticket' || this.sheet === 'keys') {
      const quote = b.querySelector<HTMLElement>('.dl-said');
      if (quote) { quote.hidden = false; quote.hidden = b.scrollHeight > b.clientHeight + 1; }
      return;
    }
    if (this.sheet !== 'book' && this.sheet !== 'compare') return;
    this.more.hidden = !long(b); if (this.more.hidden) return;
    this.more.textContent = this.atEnd ? '↑   Read back' : 'Read on   ↓';
    if (this.atEnd) return;
    const edge = b.getBoundingClientRect().bottom;
    for (const child of b.children) {
      const r = child.getBoundingClientRect(); if (r.bottom <= edge || r.top >= edge) continue;
      const step = parseFloat(getComputedStyle(child).lineHeight), room = edge - r.top;
      const clip = step > 0 ? room % step : room;
      b.style.clipPath = `inset(0 0 ${Math.ceil(clip)}px 0)`; break;
    }
  }
  private read(d: -1 | 1): void { if (leaf(this.body, d)) this.sh.ctx.host.sound('move'); }
  private action(label: string, act: () => void, disabled = false): void {
    const b = button('dl-action', act, label); b.disabled = disabled; this.card.appendChild(b);
  }
  private power(kw: number): string { return this.sh.ctx.settings().units === 'mph' ? `${Math.round(kw * 1.341)} bhp` : `${Math.round(kw)} kW`; }
  private front(): void {
    const { m, maker } = this, l = lineOf(m.id), bad = troubles(m);
    const state = bad.length ? listed(bad.map(f => called(m, f))) : 'No faults';
    add(this.body, [
      h('div', 'dl-meta', `${m.year}   /   ${mileage(m, this.sh.ctx.settings().units)}   /   ${colourOf(m.paint)}`),
      h('div', 'dl-numbers', h('b', '', this.power(l.kw)), h('b', '', `${l.kg.toLocaleString('en-GB')} kg`)),
      this.gone ? h('p', '', 'Somebody has the keys. Another lot on Saturday.') : this.used ?
        h('p', bad.length ? 'dl-problem' : '', state, h('span', 'dl-long', '. Four weeks’ cover.')) :
        h('p', 'dl-long', rebuilt(m.id) ? `Rebuilt to the drawings from ${m.year}, right down to the last nut.` : 'Straight from the works. Eight weeks’ cover.'),
      speak(maker, this.used ? 1 : 0),
    ]);
    this.action(this.gone ? 'See the new ones' : 'Look closer', () => this.accept());
  }
  private book(): void {
    const { m, maker } = this, { id } = m, bad = troubles(m);
    const worn = FAULTS.filter(f => ill(m, f) && ill(m, f) < TROUBLE);
    const times = mile(id, m.parts), { kw, kg } = lineOf(id), pull = kw * 1000 / kg, { wheelbase } = CAR_SPEC[id];
    const field = pull < 60 ? 'Keep it rolling. Every slow corner costs you up the next hill.' : pull < 110 ? 'On a tight rallycross lap the start matters more than top speed.' : 'Plenty for the long straights. Feed it in gently out of a loose bend.';
    const cover = (['engine', 'clutch', 'synchros', 'dampers', 'wiring'] as const).filter(f => canHave(id, f)).map(f => f === 'wiring' ? 'electrics' : f);
    const guard = groupOf(id, 'guard').name, need = checks(CLASSES[2]!, m).filter(c => !c.ok);
    const national = need.reduce((v, c) => { const { part, fault } = NEED[c.id]; return v + (part ? this.sh.book.priceOf(m, part, 1) : cost(m, fault!)); }, 0);
    add(this.body, [
      h('div', 'dl-meta', `${m.year}   /   ${mileage(m, this.sh.ctx.settings().units)}   /   ${colourOf(m.paint)}`),
      ...bad.map(f => figure(`${called(m, f)} · ${WEAR_WORD(ill(m, f))}`, pounds(cost(m, f)), 'fault')),
      bad.length ? null : h('p', '', !this.used && rebuilt(id) ? `Rebuilt by the works to the drawings from ${m.year}. No faults.` : 'No faults on the ticket.'),
      worn.length ? h('p', '', `Wear on ${listed(worn.map(f => called(m, f).toLowerCase()))}.`) : null,
      h('h4', '', `${COVER[this.used ? 'used' : 'new']} weeks under guarantee`),
      h('p', '', `New faults in the ${listed(cover)} put right after each road. No knocks, tyres or brakes.`),
      h('h4', '', 'Rally and rallycross'),
      h('p', '', `${this.power(pull)} per tonne. ${field}`),
      figure('Wheelbase', `${wheelbase.toFixed(2)} m`),
      ...(times[0] ? [h('p', 'dl-small', 'The club tried a sound one over three roads. Seconds to the mile.'),
        ...GROUNDS.map((ground, i) => figure(capital(ground), `${times[i]!.toFixed(1)} s`))] : []),
      h('p', '', `Ready for Novice. Club needs a ${guard.toLowerCase()}. Road tyres suit tarmac. On loose ground fit gravel tyres, on snow use studs.`),
      figure(guard, pounds(this.sh.book.priceOf(m, 'guard', 1))), figure('Gravel wheels and tyres', pounds(this.sh.book.priceOf(m, 'tyres', 1))),
      figure('All the jobs for National', pounds(national)),
      h('p', '', this.used ? `A new one costs ${pounds(listPrice(id) - this.offer.price)} more.` : `At the gate we’d give ${pounds(dealer(m))} for it.`),
      speak(maker, 2), h('p', 'dl-small', maker.line),
    ]);
  }
  private compare(): void {
    const a = this.sh.book.motor!, b = this.m, bench = this.sh.ctx.host.privateer.bench;
    const us = bench(a), them = bench(b), mph = this.sh.ctx.settings().units === 'mph', speed = mph ? '60 mph' : '100 km/h';
    const time = (n: number) => Number.isFinite(n) ? `${n.toFixed(1)} s` : '—', length = (n: number) => Number.isFinite(n) ? `${n.toFixed(1)} m` : '—';
    const row = (k: string, x: string, y: string) => h('div', 'dl-versus', h('span', '', k), h('b', '', x), h('b', '', y));
    const x = mph ? us.sixty : us, y = mph ? them.sixty : them;
    add(this.body, [row('On gravel', CAR_SPEC[a.id].name, CAR_SPEC[b.id].name), row('Power', this.power(us.power), this.power(them.power)),
      row('Weight', `${Math.round(us.weight)} kg`, `${Math.round(them.weight)} kg`),
      row(`0 to ${speed}`, time(x.sprint), time(y.sprint)), row(`${speed} to rest`, length(x.stop), length(y.stop)),
      row('Tyres', pounds(this.sh.book.priceOf(a, 'tyres', 1)), pounds(this.sh.book.priceOf(b, 'tyres', 1))),
      h('p', '', `Your ${nameOf(a.id)} as it stands today. We’d allow ${pounds(dealer(a))} for it.`),
      h('p', 'dl-small', `The club measured both on gravel. A dash means it never reached ${speed}. Tyres are a set of gravel wheels at this week’s price.`)]);
  }
  private paint(): void {
    const chips = h('div', 'dl-chips');
    COLOURS.forEach(([hex, word], i) => {
      const b = button(i === this.shade ? 'on' : '', () => this.mix(i)); b.style.backgroundColor = hex; b.setAttribute('aria-label', word); chips.appendChild(b);
    });
    add(this.body, [h('h4', '', capital(colourOf(this.m.paint))), chips, h('p', '', 'Any of these, for the same money.')]);
    this.action('Keep this colour', () => this.accept());
  }
  private mix(i: number): void {
    const { id } = this.m; this.colours.set(id, (i + COLOURS.length) % COLOURS.length);
    this.offer.motor.paint = this.ticket(id).motor.paint; this.sh.ctx.host.sound('move'); this.display(); this.render();
  }
  private trial(): void {
    const { book } = this.sh, short = book.money < EXCESS;
    add(this.body, [h('h4', '', `${LANE.name} · ${LANE.length} metres`),
      h('p', '', 'A few bends in the evening light. No fee, no time to beat and no week lost.'),
      h('p', '', `You pay for damage you do, even if you turn back. The most you can pay is ${pounds(EXCESS)}. Wear is on us.`),
      short ? h('p', '', `Keep ${pounds(EXCESS)} in the tin for the insurance.`) : null]);
    this.action(short ? `${pounds(EXCESS - book.money)} short` : this.sure ? 'Drive now?' : 'Ask for the keys', () => this.accept(), short);
  }
  private bill(): void {
    const { book } = this.sh, { old, due } = this, left = book.money - due;
    const full = !old && book.motors.length >= ROOM, short = left < 0, bad = troubles(this.m);
    const condition = bad.length ? listed(bad.map(f => called(this.m, f))) : 'No faults';
    const arrow = (d: number) => button('', () => this.trade(d), d < 0 ? '‹' : '›');
    if (book.motor) this.body.appendChild(h('div', 'dl-change', arrow(-1), h('b', '', old ? `${this.exchange + 1}. ${CAR_SPEC[old.id].name} with parts` : 'No part exchange'), arrow(1)));
    add(this.body, [old ? figure(`${old.year} · ${colourOf(old.paint)} · ${mileage(old, this.sh.ctx.settings().units)}`, `−${pounds(dealer(old))}`) : null,
      figure(due < 0 ? 'We pay you' : 'To pay', pounds(Math.abs(due)), 'total'), figure(short ? 'Short by' : 'Left in the tin', pounds(Math.abs(left)), short ? 'fault' : ''),
      h('p', 'dl-state', h('span', bad.length > 1 ? 'dl-long' : '', capital(colourOf(this.m.paint)), ' · '), condition, h('span', 'dl-long', ' · Collection today')),
      old ? h('p', 'dl-small dl-long', 'All parts fitted to the old car go with it.') : null,
    ]);
    this.action(full ? 'Choose a car to exchange' : short ? `${pounds(-left)} short` : this.sure ? (old ? 'Hand over the keys?' : `Pay ${pounds(due)}?`) : 'Buy this car', () => this.accept(), full || short);
  }
  private trade(d: number): void {
    const n = this.sh.book.motors.length + 1; this.exchange = (this.exchange + 1 + d + n) % n - 1; this.sure = false; this.sh.ctx.host.sound('move'); this.render();
  }
  private handover(): void {
    add(this.body, [key(), h('h4', '', `Guaranteed through week ${this.m.guarantee}`), speak(this.maker, 3)]);
    this.action('Take it home', () => this.accept());
  }
  private accept(): void {
    const { sh, sheet } = this;
    if (sheet === 'ticket') { if (this.gone) this.switch(false); else { sh.ctx.host.sound('select'); this.open('book'); } }
    else if (sheet === 'keys') { sh.ctx.host.sound('select'); sh.go('garage', 'car' + sh.book.chosen); }
    else if (sheet === 'trial') {
      if (sh.book.money < EXCESS) { sh.ctx.host.sound('back'); return; }
      if (!this.sure) { this.sure = true; sh.ctx.host.sound('move'); this.render(); return; }
      if (!sh.book.borrow(this.offer)) { sh.ctx.toast('The book has changed. Have another look.'); this.enter(); return; }
      this.out = true; sh.ctx.host.sound('select'); sh.ctx.host.privateer.drive();
    } else if (sheet === 'bill') {
      if (this.due > sh.book.money || (!this.old && sh.book.motors.length >= ROOM)) { sh.ctx.host.sound('back'); return; }
      if (!this.sure) { sh.ctx.host.sound('move'); this.sure = true; this.render(); return; }
      const m = sh.book.take(this.offer, this.old);
      if (!m) { sh.ctx.toast('The book has changed. Have another look.'); this.enter(); return; }
      this.offer.motor = m; this.display(); sh.ctx.host.sound('prize'); this.open('keys');
    } else this.choose(this.pages[(this.pages.findIndex(p => p[0] === sheet) + 1) % this.pages.length]![0]);
  }
  nav(input: NavInput): boolean {
    if (input === 'back' || input === 'start') {
      if (this.sheet === 'ticket') return false;
      this.sh.ctx.host.sound('back');
      if (this.sheet === 'keys') this.enter(); else if (this.sure) { this.sure = false; this.render(); } else this.open('ticket');
      return true;
    }
    if (input === 'ok') { this.accept(); return true; }
    if (this.sheet === 'keys') return true;
    if (input === 'tabL' || input === 'tabR') { this.switch(!this.used); return true; }
    if (this.sheet === 'ticket') return this.bar.nav(input);
    const d = input === 'left' || input === 'up' ? -1 : 1;
    if (input === 'left' || input === 'right') { const p = this.pages; this.choose(p[(p.findIndex(i => i[0] === this.sheet) + d + p.length) % p.length]![0]); }
    else if (input === 'up' || input === 'down') {
      if (this.sheet === 'paint') this.mix(this.shade + d);
      else if (this.sheet === 'bill' && this.sh.book.motor) this.trade(d); else this.read(d);
    }
    return true;
  }
  prompts(): PromptDef[] {
    const s = this.sheet, browse = s === 'ticket', keys = s === 'keys';
    if (keys) return [{ nav: 'ok', label: 'Garage' }, { nav: 'back', label: 'Dealers' }];
    const up = browse ? 'Maker' : s === 'paint' ? 'Colour' : s === 'bill' && this.sh.book.motor ? 'Part exchange' : long(this.body) ? 'Read on' : '';
    return [...(up ? [{ nav: 'up', label: up } as const] : []), { nav: 'left', label: browse ? 'Model' : 'Page' }, { nav: 'ok', label: browse ? (this.gone ? 'New' : 'Look closer') : s === 'trial' ? (this.sure ? 'Drive' : 'Ask') : s === 'bill' ? (this.sure ? 'Confirm' : 'Buy') : 'Next', only: 'keys' },
      { nav: 'tabL', label: this.used ? 'New' : 'Second-hand' }, { nav: 'back', label: browse ? 'Map' : this.sure ? 'Cancel' : 'Cars' }];
  }
}

export const DEALER_CSS = css`
/* Leave a clear window between the enamel signs and the paper ticket. */
.foc-priv[data-tab=dealer] .pv-tabs { gap: 31u; }
.foc-priv[data-tab=dealer] .foc-tab { white-space: nowrap; }
.foc.compact .foc-priv[data-tab=dealer] .pv-tabs { gap: 19u; }
.foc.compact .foc-priv[data-tab=dealer] .pv-tabs .foc-tab { font-size: 28u; }
.foc-priv[data-tab=dealer]:not(.alone) > .foc-shade.wide { background: linear-gradient(180deg, #06080af7, #06080ac7 15%, transparent 32%, transparent 65%, #06080ae6 94%), linear-gradient(90deg, #06080af7, #06080aac 19%, transparent 36%, transparent 68%, #06080a96 95%); }
.pv-dealerpage { --side: 340u; --slip: 448u; --foot: 140u; --small: 22u; --gap: 26u; --edge: 24u; --line: rgba(42,35,27,.25); }
.pv-dealerpage .foc-cross { --rail: var(--side); }
.dl-counter { display: flex; position: absolute; top: 0; left: 0; width: calc(var(--side) - 12u); border: var(--hairline) solid var(--hair); }
.dl-counter button { flex: auto; color: var(--ink); background: #101315bc; padding: 13u 12u; font: 600 28u/1 'FOC Cond', sans-serif; letter-spacing: .02em; text-align: center; }
.dl-counter button.on { background: var(--sig); color: #17191a; } .dl-counter button:not(.on):hover { background: #393c3d; }
.pv-dealerpage .cross-rows { top: 70u; bottom: 48u; mask-image: linear-gradient(#000 calc(100% - 25u), transparent); }
.dl-count, .dl-more { display: flex; justify-content: space-between; align-items: center; font: 600 22u/1 'FOC Cond', sans-serif; letter-spacing: .07em; text-transform: uppercase; border-top: var(--hairline) solid var(--hair); }
.dl-count { position: absolute; bottom: 0; left: 0; height: 48u; width: calc(var(--side) - 12u); color: var(--ink); background: #0c1011c9; }
.dl-count button { width: 64u; height: 100%; text-align: center; color: var(--sig); font: 400 30u/1 sans-serif; }
.dl-count button:hover { background: #ffffff2b; }
.dl-more { flex: none; padding: 12u 0 0; margin-top: 6u; color: var(--dl-ink); justify-content: flex-end; border-color: var(--line); }
.dl-more:hover { text-decoration: underline; } .dl-more[hidden] { display: none; }
.pv-dealerpage:not([data-sheet=ticket]) .dl-count { opacity: .6; }
.pv-dealerpage .cross-row .v { order: -1; } .pv-dealerpage .v svg { width: 47u; height: 47u; }
.pv-dealerpage .cross-row { min-height: 76u; padding-left: 16u; gap: 18u; }
.pv-dealerpage .cross-row.is-on { background: linear-gradient(95deg, var(--dl-ink), #17191ecc); }
.pv-dealerpage .cross-row.is-on .k { color: var(--ink); }
.pv-dealerpage .cross-tiles, .dl-choices { left: calc(var(--side) + var(--gap)); right: 0; height: var(--foot); }
.pv-dealerpage .cross-tile { width: clamp(315u, 32.5%, 475u); display: flex; flex-direction: column; justify-content: center; align-items: flex-start; padding: 10u 12u 10u 152u; background: #0b0e10ed; }
.pv-dealerpage .cross-tile.is-focus { background: linear-gradient(110deg, #12161a, var(--dl-ink)); }
.pv-dealerpage .cross-tile.is-focus .mark { color: var(--dl-light); }
.pv-dealerpage .cross-tile small { font-size: 20u; }
.pv-dealerpage .face { position: absolute; left: 0; top: 0; width: 150u; bottom: 0; mask-image: linear-gradient(90deg, #000 70%, transparent); }
.dl-photo { width: 100%; height: 100%; background: #101416 center 60% / cover no-repeat; }
.dl-glass { position: absolute; left: calc(var(--side) + var(--gap)); right: calc(var(--slip) + var(--gap)); top: 0; bottom: var(--foot); display: flex; flex-direction: column; justify-content: center; align-items: center; background: radial-gradient(ellipse at center, var(--dl-ink), #0b0e1066 60%, transparent 75%); pointer-events: none; }
.dl-glass b { margin-top: 10u; font: 600 38u/1 'FOC Cond', sans-serif; }
.dl-glass span { font-size: 22u; color: var(--dim); } .dl-glass.here { opacity: 0; transition: opacity .24s; }
.dl-glass svg { width: 136u; height: 136u; box-shadow: 0 14u 34u #0005; }
.dl-ticket { position: absolute; top: 0; right: 0; bottom: calc(var(--foot) + 20u); width: var(--slip); display: flex; flex-direction: column; background: linear-gradient(115deg, #fbf7e9, #e7e0cc); color: var(--print); padding: var(--edge); box-shadow: 0 15u 45u #0006; }
.dl-head, .dl-model, .dl-figure, .dl-change { display: flex; justify-content: space-between; align-items: center; gap: 8u; }
.dl-head { color: var(--dl-ink); border-bottom: 3u solid; padding-bottom: 10u; font: 600 22u/1.05 'FOC Cond', sans-serif; letter-spacing: .09em; text-transform: uppercase; }
.dl-model { font: 600 46u/1.04 'FOC Cond', sans-serif; padding: 12u 0; }
.dl-model strong { font-weight: 600; color: var(--dl-ink); font-size: 40u; }
.dl-copy { font: 400 25u/1.22 'FOC Text', sans-serif; flex: 1; min-height: 0; overflow: hidden auto; scrollbar-width: thin; scrollbar-color: #47362355 transparent; overscroll-behavior: contain; touch-action: pan-y; }
.dl-copy > * + * { margin-top: 12u; }
.dl-meta { font-size: 24u; }
.dl-problem { color: #932d1e; font-weight: 500; }
.dl-problem .dl-long { color: var(--print); font-weight: 400; }
.pv-dealerpage .cross-tiles:has(:nth-child(4).cross-tile) .cross-tile { width: calc(25% - 9u); padding-left: 126u; }
.pv-dealerpage .cross-tiles:has(:nth-child(4).cross-tile) .face { width: 125u; }
.dl-numbers { display: flex; justify-content: space-between; border-block: var(--hairline) solid var(--line); padding: 10u 0; font: 600 32u/1 'FOC Cond', sans-serif; }
.dl-numbers b { font-weight: 600; }
.dl-said { font: italic 24u/1.24 Georgia, serif; color: var(--dl-ink); border-top: var(--hairline) dashed var(--line); padding: 14u 0 4u; }
.dl-said b { font: 600 22u/1 'FOC Cond', sans-serif; letter-spacing: .04em; margin-left: 12u; }
.dl-figure { padding: 6u 0; border-bottom: var(--hairline) solid var(--line); font-size: var(--small); }
.dl-figure + .dl-figure, .dl-versus + .dl-versus { margin-top: 0; }
.dl-figure b, .dl-versus b { font: 600 25u/1 'FOC Cond', sans-serif; }
.dl-figure.fault { color: #a72e1d; } .dl-figure.total, .dl-figure.total b { font: 600 33u/1.2 'FOC Cond', sans-serif; }
.dl-copy h4 { color: var(--dl-ink); font: 600 30u/1.04 'FOC Cond', sans-serif; }
.dl-small { font-size: var(--small); }
.dl-versus { display: grid; grid-template-columns: 1.15fr 1fr 1fr; gap: 5u; padding: 9u 0; border-bottom: var(--hairline) solid var(--line); font-size: var(--small); }
.dl-versus b { text-align: right; } .dl-versus b:last-child { color: var(--dl-ink); }
.dl-action { flex: none; display: block; width: 100%; text-align: center; font: 600 30u/1 'FOC Cond', sans-serif; background: var(--dl-ink); color: #fffdf5; margin-top: 12u; padding: 13u; }
.dl-action:hover, .dl-choices button:hover, .dl-change button:hover { filter: brightness(1.28); }
.dl-action:disabled { background: #655f54; cursor: default; }
.dl-change { border-block: 2u solid var(--line); font: 500 26u/1 'FOC Cond', sans-serif; }
.dl-change button { color: var(--dl-ink); font-size: 44u; text-align: center; width: 60u; height: 64u; }
.dl-key { margin: 26u auto; width: 156u; height: 100u; transform: rotate(-25deg); color: var(--dl-ink); }
.dl-chips { display: grid; grid-template-columns: repeat(4,1fr); gap: 12u; padding: 6u; }
.dl-chips button { height: 56u; box-shadow: inset 0 2u 4u rgba(0,0,0,.22); } .dl-chips button.on { outline: 4u solid var(--print); outline-offset: 2u; }
.dl-choices { position: absolute; bottom: 0; display: flex; align-items: center; gap: 12u; }
.dl-choices button { flex: 1; max-width: 340u; text-align: center; padding: 26u 0; border-top: 5u solid var(--hair); background: #0a0d10e8; font: 600 30u/1.05 'FOC Cond', sans-serif; }
.dl-choices button.on { color: var(--sig); border-color: var(--sig); background: #282a2b; }
.pv-dealerpage[data-sheet=ticket] .dl-choices, .pv-dealerpage:not([data-sheet=ticket]) .cross-tiles { display: none; }
.pv-dealerpage:not([data-sheet=ticket]) .cross-rows { opacity: .6; }
.pv-dealerpage:not([data-sheet=ticket]) { --foot: 96u; }
.pv-dealerpage[data-sheet=keys] { --foot: 0u; }
.foc.compact .pv-dealerpage { --side: 254u; --slip: 380u; --foot: 90u; --small: 19u; --gap: 14u; --edge: 12u; }
.foc.compact .pv-dealerpage:not([data-sheet=ticket]) { --foot: 60u; }
.foc.compact .pv-dealerpage .foc-cross { --rail: var(--side); }
.foc.compact .dl-counter button { padding: 10u 4u; font-size: 23u; }
.foc.compact .pv-dealerpage .cross-rows { top: 52u; bottom: 40u; }
.foc.compact .dl-count { height: 40u; font-size: 18u; }
.foc.compact .dl-count button { width: 46u; font-size: 24u; }
.foc.compact .dl-more { font-size: 18u; padding-top: 5u; }
.foc.compact .pv-dealerpage .v svg { width: 36u; height: 36u; }
.foc.compact .pv-dealerpage .cross-row { min-height: 58u; gap: 10u; }
.foc.compact .pv-dealerpage .cross-tile { width: 32%; padding: 4u 8u 5u 98u; gap: 0; min-height: 70u; }
.foc.compact .pv-dealerpage .face { width: 96u; }
.foc.compact .pv-dealerpage .cross-tile b { font-size: 25u; }
.foc.compact .pv-dealerpage .cross-tile small { font-size: 17u; }
.foc.compact .dl-ticket { bottom: calc(var(--foot) + 10u); }
.foc.compact .dl-head { font-size: 18u; padding-bottom: 5u; }
.foc.compact .dl-model { padding: 6u 0; font-size: 33u; } .foc.compact .dl-model strong { font-size: 30u; }
.foc.compact .dl-copy { font-size: 20u; line-height: 1.13; }
.foc.compact .dl-copy > * + * { margin-top: 6u; }
.foc.compact .dl-meta { font-size: 20u; }
.foc.compact .dl-said { padding: 5u 0; font-size: 18u; } .foc.compact .dl-said b { font-size: 18u; }
.foc.compact .dl-numbers, .foc.compact .dl-copy h4, .foc.compact .dl-figure.total b { font-size: 24u; padding: 3u 0; }
.foc.compact .dl-action, .foc.compact .dl-choices button { font-size: 24u; padding: 9u 0; } .foc.compact .dl-action { margin-top: 6u; }
.foc.compact .dl-versus, .foc.compact .dl-figure { padding: 4u 0; margin-top: 0; } .foc.compact .dl-versus b, .foc.compact .dl-figure b { font-size: 21u; }
.foc.compact .dl-change { font-size: 23u; }
.foc.compact .dl-chips { gap: 8u; grid-template-columns: repeat(6, 1fr); } .foc.compact .dl-chips button { height: 43u; }
.foc.compact .dl-long, .dl-said[hidden] { display: none; }
.foc.compact .pv-dealerpage .cross-tiles:has(:nth-child(4).cross-tile) .cross-tile { width: calc(25% - 7u); padding-left: 82u; }
.foc.compact .pv-dealerpage .cross-tiles:has(:nth-child(4).cross-tile) .face { width: 81u; }
.foc.compact .pv-dealerpage[data-sheet=bill] .dl-figure { padding: 2u 0; }
.foc.compact .pv-dealerpage[data-sheet=bill] .dl-figure.total { font-size: 24u; }
.foc.compact .dl-change button { height: 36u; line-height: .67; }
.foc.compact .dl-state { font: 500 20u/1.06 'FOC Cond', sans-serif; }
.foc.compact .dl-key { width: 100u; height: 68u; margin: 14u auto; }
`;
