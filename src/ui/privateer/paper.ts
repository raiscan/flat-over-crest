/** The Crest & District Advertiser: cars for sale, a ring in red pencil round the one that is being thought about, and its owner on the telephone. */
import { lineOf } from '../../shared/privateer/cars.ts';
import { FAULT, WEAR_WORD } from '../../shared/privateer/faults.ts';
import { mileage, feelOf, ill, nameOf, troubles } from '../../shared/privateer/motor.ts';
import { colourOf } from '../../shared/privateer/paint.ts';
import { lookFee, type Ad } from '../../shared/privateer/paper.ts';
import { GROUP, groupOf } from '../../shared/privateer/parts.ts';
import { SYSTEM, standard } from '../../shared/privateer/tech.ts';
import { firstBill } from './desk.ts';
import type { PromptDef } from '../core.ts';
import { add, clear, h, s, toggle } from '../dom.ts';
import type { NavInput } from '../types.ts';
import { Buttons, READ, capital, leaf, long, many, pounds, say, title, type Page, type Press, type Shell } from './kit.ts';

const NEWS = ['Weather: yes.', 'Cat up tree. Cat down again.', 'Found: one glove, left. Lost: one glove, left.', 'To the person who took our gate: it is quite heavy, is it not.', 'Village dance postponed until it stops.', 'Weather: more of it.', 'Bring-and-buy sale: much brought, little bought.', 'Correction: the vicar did not win the pig. The pig won.', 'Choir seeks tenor. Also a bus.', 'Bridge closed to lorries, hay carts and Geoff.'];
/** a ring drawn round it by hand; `k` makes the next one a little different */
const ring = (k: number): SVGSVGElement => s('svg', { class: 'ring', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, s('path', { d: `M${14 + k} 7 C 40 -2, 82 ${-1 + k}, 97 16 C 104 44, 101 78, 88 94 C 62 103, 24 ${102 - k}, 5 91 C -4 70, -3 30, 8 9 C 24 ${1 + k}, 46 0, 62 3`, 'vector-effect': 'non-scaling-stroke' }));

export class PaperPage implements Page {
  readonly el: HTMLElement; private sheet = h('div', 'pv-paper'); private slip = h('div', 'pv-card'); private body = h('div', 'pv-body'); private buttons: Buttons;
  private els: HTMLElement[] = []; private index = 0; private week = 0; private said: { week: number; ad: number; text: string } | null = null; /** the offer on the tip of the tongue */ private bid: number | null = null; private timer = 0;
  constructor(private sh: Shell) { this.buttons = new Buttons(sh.ctx); this.slip.append(this.body, this.buttons.el); this.el = h('div', 'pv-page pv-paperpage', this.sheet, this.slip); }
  private get ad(): Ad | undefined { return this.sh.book.ads[this.index]; }

  enter(): void {
    const { book } = this.sh;
    if (this.said?.week !== book.week) this.said = null;
    if (!book.motors.length || !this.ad || this.week !== book.week) {
      const own = book.motors.some(m => !lineOf(m.id).humble);
      const live = book.ads.filter(a => !a.gone);
      const first = !book.motors.length ? live.sort((a,b) => a.ask - b.ask)[0] : live.find(a => a.ask <= book.money && (own || !lineOf(a.motor.id).humble));
      this.index = Math.max(0, book.ads.indexOf(first ?? live[0]));
    }
    this.week = book.week; this.bid = null; this.buttons.focus(false); this.print(); this.focus(this.index, false);
  }
  leave(): void { clearTimeout(this.timer); }
  get deep(): boolean { return this.bid !== null || this.buttons.live; }
  private print(): void {
    const { book, ctx } = this.sh, top = this.sheet.scrollTop; clear(this.sheet); this.els = book.ads.map((ad, i) => {
      const m = ad.motor, el = h('div', 'ad' + (ad.gone ? ' gone' : ''), h('h4', '', `${nameOf(m.id)}`), h('div', 'facts', `${m.year}, ${colourOf(m.paint)}, ${mileage(m, ctx.settings().units)}`), h('p', '', ad.lines.join(' ')), h('div', 'foot', h('span', '', ad.owner), h('b', '', pounds(ad.ask))), ad.gone ? h('div', 'stamp', ad.gone === 'sold' ? 'Sold' : 'Rang off') : null, ring(i % 4));
      el.addEventListener('click', () => { if (this.index !== i) ctx.host.sound('move'); this.focus(i, false); }); return el;
    });
    add(this.sheet, [h('div', 'mast', h('small', '', `No. ${1186 + book.week}`), h('b', '', 'The Crest & District Advertiser'), h('small', '', 'Saturday, 20p')), h('div', 'news', book.news || NEWS[book.week % NEWS.length]!), h('div', 'ads', ...this.els),
      h('div', 'box', h('b', '', 'Parts, second-hand: '), `${book.shelf.map(g => (book.motor ? groupOf(book.motor.id, g) : GROUP[g]).name.toLowerCase()).join(', ')}. Half price, this week only. Collect. Bring a friend with a van.`)]); this.sheet.scrollTop = top;
  }
  private focus(i: number, sound = true): void {
    const n = this.els.length; if (!n) return; i = Math.max(0, Math.min(n - 1, i)); if (i !== this.index) { this.bid = null; if (sound) this.sh.ctx.host.sound('move'); } this.index = i; this.els.forEach((e, k) => toggle(e, 'is-focus', k === i)); this.buttons.focus(false); this.write();
    // The adverts are measured from the grid below the headline. Leave the parts box in view on the last row if it fits.
    const el = this.els[i]!, box = this.sheet, top = (el.parentNode as HTMLElement).offsetTop + el.offsetTop;
    const last = Math.floor(i / 2) === Math.floor((n - 1) / 2), want = i < 2 ? 0 : last ? box.scrollHeight : box.scrollTop;
    box.scrollTop = Math.max(0, Math.min(top - 6, Math.max(want, top + el.offsetHeight + 6 - box.clientHeight)));
    clearTimeout(this.timer); this.timer = window.setTimeout(() => { const ad = this.ad; this.sh.show(ad && ad.gone !== 'sold' ? ad.motor : null); }, 380);
  }
  /** what is known about the car, and what can be done */
  private write(): void {
    const { sh, sh: { book } } = this, ad = this.ad!, m = ad.motor, i = this.index, bad = troubles(m).filter(f => m.known.includes(f)), has = standard(m.id, m.year), quote = this.said?.week === book.week && this.said.ad === i ? this.said.text : '', fee = lookFee(ad.ask), shut = book.shut(i), yours = book.motors.some(q => q.since === book.week && q.id === m.id && q.year === m.year && q.paid === ad.ask), reserve = firstBill(book); clear(this.body);
    add(this.body, [title(`${m.year} ${nameOf(m.id)}`, ad.gone === 'sold' ? yours ? 'Yours now' : 'Sold' : `${ad.owner} wants ${pounds(ad.ask)}`), quote ? h('p', 'quote', `\u201c${quote}\u201d`) : null]);
    if (this.bid !== null) { add(this.body, [h('div', 'bid', this.arrow(-1), h('b', '', pounds(this.bid)), this.arrow(1)), say('One offer. After that the price stands, or the line is dead.')]); this.buttons.set([{ label: 'Say it', act: () => this.offer() }, { label: 'Better not', act: () => { this.bid = null; this.write(); this.buttons.focus(true); sh.changed(); } }]); return; }
    if (ad.gone === 'sold') add(this.body, [say(!yours ? 'Sold earlier this week.' : reserve ? 'The garage has the job card. The examiner is under Licences.' : 'It stands in your garage now. It has already left a mark on the floor.')]);
    else if (ad.gone) add(this.body, [say('Rang off. There will be another paper next Saturday.')]);
    else {
      if (!book.motors.length && !shut) {
        const left = book.money - ad.ask;
        add(this.body, [say(`${pounds(left)} left.` + (reserve ? ` Keep ${pounds(reserve)} for tests and entry.` : ''), left < reserve ? 'warning' : 'sumline')]);
      }
      add(this.body, [ad.seen ? (bad.length ? h('div', 'jobs', ...bad.map(f => h('div', '', h('span', '', FAULT[f].name), h('i', '', WEAR_WORD(ill(m, f))), h('b', '', pounds(book.price(m, f))), h('small', '', feelOf(m, f))))) : say('Looked underneath with a torch. Nothing. Really nothing.')) : say(lineOf(m.id).humble ? 'Nobody has looked underneath. The words are all there is to go by.' : 'Nobody has looked underneath. At this price somebody should.'),
        ad.seen && bad.length ? say(`${pounds(bad.reduce((n, f) => n + book.price(m, f), 0))} to put all of it right.`, 'sumline') : null, has.length ? say(`Came with ${has.map(x => SYSTEM[x].short).join(', ')}.`, 'dim') : say('No electronics. It does what it is told.', 'dim')]);
    }
    const press: Press[] = ad.gone ? [] : [shut === 'money' ? { label: `${pounds(ad.ask - book.money)} short`, act: () => {}, off: true } : shut === 'room' ? { label: 'The garage is full', act: () => {}, off: true } : { label: `Buy it, ${pounds(ad.ask)}`, sure: `Hand over ${pounds(ad.ask)}?`, act: () => { book.buy(i); sh.ctx.toast('A pleasure doing business'); this.said = null; this.print(); this.focus(i, false); sh.changed(); } },
      ...(ad.firm ? [] : [{ label: 'Make an offer', act: () => { this.bid = this.round(Math.min(ad.ask * 0.85, Math.max(book.money, 5))); this.write(); this.buttons.focus(true); sh.changed(); } }]),
      ...(ad.seen ? [] : [{ label: `Look underneath, ${pounds(fee)}`, off: book.money < fee, act: () => { const news = book.inspect(i); if (news) sh.ctx.toast(news.length ? `${capital(many(news.length, 'fault'))}, and a spider` : 'Clean as a whistle'); this.write(); this.buttons.focus(true); sh.changed(); } }])];
    this.buttons.set(press); this.body.scrollTop = 0; toggle(this.slip, 'long', long(this.body));
  }
  private arrow(dir: -1 | 1): HTMLElement { const b = h('button', 'chev', dir < 0 ? '\u2212' : '+'); b.type = 'button'; b.addEventListener('click', () => this.raise(dir)); return b; }
  private get step(): number { const { ask } = this.ad!; return ask < 400 ? 5 : ask < 2000 ? 25 : ask < 10000 ? 100 : 500; }
  private round(x: number): number { return Math.max(this.step, Math.round(x / this.step) * this.step); }
  private raise(dir: -1 | 1): void { if (this.bid === null) return; const top = Math.min(this.ad!.ask, this.sh.book.money); this.bid = Math.max(this.step, Math.min(top, this.bid + dir * this.step)); this.sh.ctx.host.sound('move'); this.body.querySelector('.bid b')!.textContent = pounds(this.bid); }
  private offer(): void {
    const { sh } = this, r = sh.book.offer(this.index, this.bid!); this.bid = null; if (r) { this.said = { week: sh.book.week, ad: this.index, text: r.said }; sh.ctx.host.sound(r.answer === 'insulted' ? 'penalty' : 'medal'); } this.print(); this.focus(this.index, false); this.buttons.focus(this.buttons.count > 0); sh.changed();
  }
  nav(input: NavInput): boolean {
    if (this.bid !== null) { if (input === 'left' || input === 'right') { this.raise(input === 'left' ? -1 : 1); return true; } if (input === 'back') { this.bid = null; this.write(); this.buttons.focus(true); this.sh.changed(); return true; } if (input === 'ok') { this.offer(); return true; } return input === 'up' || input === 'down'; }
    if (this.buttons.live) { if (input === 'back') { this.sh.ctx.host.sound('back'); this.buttons.focus(false); this.sh.changed(); return true; } if (input !== 'up' && input !== 'down') { const done = this.buttons.nav(input); this.sh.changed(); return done; } if (leaf(this.body, input === 'up' ? -1 : 1)) return true; this.buttons.focus(false); this.sh.changed(); }
    const way = { left: -1, right: 1, up: -2, down: 2 }[input as 'left']; if (way) { const to = this.index + way; if (to >= 0 && to < this.els.length && !(way === -1 && !(this.index % 2)) && !(way === 1 && this.index % 2)) this.focus(to); else if (way === 2 && this.index < this.els.length - 1 && this.index % 2) this.focus(this.els.length - 1); return true; }
    if (input === 'ok') { if (this.buttons.count) { this.sh.ctx.host.sound('select'); this.buttons.focus(true); this.sh.changed(); } return true; } return false;
  }
  prompts(): PromptDef[] { return this.bid !== null ? [{ nav: 'left', label: 'Change' }, { nav: 'ok', label: 'Say it', only: 'keys' }, { nav: 'back', label: 'Better not', only: 'keys' }] : this.buttons.live ? [...(this.buttons.dead ? [] : [{ nav: 'ok', label: 'Do it', only: 'keys' } as const]), { nav: 'left', label: 'Choose' }, ...(long(this.body) ? [READ] : []), { nav: 'back', label: 'Back', only: 'keys' }] : this.buttons.count ? [{ nav: 'ok', label: 'Ring up', only: 'keys' }] : []; }
}
