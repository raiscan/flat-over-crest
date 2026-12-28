/** The Crest & District Advertiser: the cars for sale in a list, the paper itself beside it with a ring in red pencil round the one that is being thought about, and its owner on the telephone. */
import { lineOf } from '../../shared/privateer/cars.ts';
import { FAULT, WEAR_WORD } from '../../shared/privateer/faults.ts';
import { mileage, feelOf, ill, nameOf, troubles } from '../../shared/privateer/motor.ts';
import { colourOf } from '../../shared/privateer/paint.ts';
import { lookFee, type Ad } from '../../shared/privateer/paper.ts';
import { GROUP, groupOf } from '../../shared/privateer/parts.ts';
import { SYSTEM, standard } from '../../shared/privateer/tech.ts';
import { firstBill } from './desk.ts';
import type { PromptDef } from '../core.ts';
import { add, clear, h, s, toggle, type Child } from '../dom.ts';
import type { NavInput } from '../types.ts';
import { Split, arrow, capital, foot, many, pounds, say, title, type Line, type Press, type Row, type Sheet, type Shell } from './kit.ts';

const NEWS = ['Weather: yes.', 'Cat up tree. Cat down again.', 'Found: one glove, left. Lost: one glove, left.', 'To the person who took our gate: it is quite heavy, is it not.', 'Village dance postponed until it stops.', 'Weather: more of it.', 'Bring-and-buy sale: much brought, little bought.', 'Correction: the vicar did not win the pig. The pig won.', 'Choir seeks tenor. Also a bus.', 'Bridge closed to lorries, hay carts and Geoff.'];
/** a ring drawn round it by hand; `k` makes the next one a little different */
const ring = (k: number): SVGSVGElement => s('svg', { class: 'ring', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, s('path', { d: `M${14 + k} 7 C 40 -2, 82 ${-1 + k}, 97 16 C 104 44, 101 78, 88 94 C 62 103, 24 ${102 - k}, 5 91 C -4 70, -3 30, 8 9 C 24 ${1 + k}, 46 0, 62 3`, 'vector-effect': 'non-scaling-stroke' }));

export class PaperPage extends Split {
  private sheet = h('div', 'pv-paper'); private els: HTMLElement[] = []; private week = 0; private said: { week: number; ad: number; text: string } | null = null; /** the offer on the tip of the tongue */ private bid: number | null = null; private timer = 0;
  constructor(sh: Shell) { super(sh, 'pv-paperpage'); this.el.append(this.sheet); }
  private get index(): number { return this.rows.index; }
  private get ad(): Ad | undefined { return this.sh.book.ads[this.index]; }

  enter(row?: string): void {
    const { book } = this.sh, was = this.ad;
    if (this.said?.week !== book.week) this.said = null;
    this.bid = null; const other = this.week !== book.week || !this.els.length; this.week = book.week; super.enter(row);
    if (!row && (!book.motors.length || !was || other)) {
      const own = book.motors.some(m => !lineOf(m.id).humble);
      const live = book.ads.filter(a => !a.gone);
      const first = !book.motors.length ? live.sort((a,b) => a.ask - b.ask)[0] : live.find(a => a.ask <= book.money && (own || !lineOf(a.motor.id).humble));
      this.rows.focus(Math.max(0, book.ads.indexOf((first ?? live[0])!)), false);
    }
  }
  leave(): void { clearTimeout(this.timer); }
  /** the paper is printed anew together with the list: what is sold is sold in both */
  protected lines(): Row[] {
    const { book, ctx } = this.sh, top = this.sheet.scrollTop; clear(this.sheet); this.els = book.ads.map((ad, i) => {
      const m = ad.motor, el = h('div', 'ad' + (ad.gone ? ' gone' : ''), h('h4', '', `${nameOf(m.id)}`), h('div', 'facts', `${m.year}, ${colourOf(m.paint)}, ${mileage(m, ctx.settings().units)}`), h('p', '', ad.lines.join(' ')), h('div', 'foot', h('span', '', ad.owner), h('b', '', pounds(ad.ask))), ad.gone ? h('div', 'stamp', ad.gone === 'sold' ? 'Sold' : 'Rang off') : null, ring(i % 4));
      el.addEventListener('click', () => this.rows.focus(i)); return el;
    });
    add(this.sheet, [h('div', 'mast', h('small', '', `No. ${1186 + book.week}`), h('b', '', 'The Crest & District Advertiser'), h('small', '', 'Saturday, 20p')), h('div', 'news', book.news || NEWS[book.week % NEWS.length]!), h('div', 'ads', ...this.els),
      h('div', 'box', h('b', '', 'Parts, second-hand: '), `${book.shelf.map(g => (book.motor ? groupOf(book.motor.id, g) : GROUP[g]).name.toLowerCase()).join(', ')}. Half price, this week only. Collect. Bring a friend with a van.`)]); this.sheet.scrollTop = top;
    return [{ head: 'Cars for sale', right: `Week ${book.week}` }, ...book.ads.map((ad, i): Row => ({ id: 'ad' + i, k: nameOf(ad.motor.id), note: `${ad.motor.year}, ${colourOf(ad.motor.paint)}`, v: ad.gone ? ad.gone === 'sold' ? 'Sold' : 'Rang off' : pounds(ad.ask), cls: ad.gone ? 'mild' : '', card: () => this.slip(ad, i) }))];
  }
  protected chosen(_: Line): void {
    this.bid = null; const i = this.index, n = this.els.length; this.els.forEach((e, k) => toggle(e, 'is-focus', k === i));
    // The adverts are measured from the grid below the headline. Leave the parts box in view on the last row if it fits.
    const el = this.els[i], box = this.sheet; if (!el) return; const top = (el.parentNode as HTMLElement).offsetTop + el.offsetTop;
    const last = Math.floor(i / 2) === Math.floor((n - 1) / 2), want = i < 2 ? 0 : last ? box.scrollHeight : box.scrollTop;
    box.scrollTop = Math.max(0, Math.min(top - 6, Math.max(want, top + el.offsetHeight + 6 - box.clientHeight)));
    clearTimeout(this.timer); this.timer = window.setTimeout(() => { const ad = this.ad; this.sh.show(ad && ad.gone !== 'sold' ? ad.motor : null); }, 380);
  }
  /** what is known about the car, and what can be done */
  private slip(ad: Ad, i: number): Sheet {
    const { sh: { book } } = this, m = ad.motor, bad = troubles(m).filter(f => m.known.includes(f)), has = standard(m.id, m.year), quote = this.said?.week === book.week && this.said.ad === i ? this.said.text : '', shut = book.shut(i), yours = book.motors.some(q => q.since === book.week && q.id === m.id && q.year === m.year && q.paid === ad.ask), reserve = firstBill(book);
    const body: Child[] = [title(`${m.year} ${nameOf(m.id)}`, ad.gone === 'sold' ? yours ? 'Yours now' : 'Sold' : `${ad.owner} wants ${pounds(ad.ask)}`), quote ? h('p', 'quote', `\u201c${quote}\u201d`) : null];
    if (this.bid !== null) return { body: [...body, h('div', 'bid', arrow(-1, () => this.raise(-1)), h('b', '', pounds(this.bid)), arrow(1, () => this.raise(1))), say('One offer. After that the price stands, or the line is dead.')], buttons: [{ label: 'Say it', act: () => this.offer() }, { label: 'Better not', act: () => this.talk(null) }] };
    if (ad.gone === 'sold') body.push(say(!yours ? 'Sold earlier this week.' : reserve ? 'The garage has the job card. The examiner is under Licences.' : 'It stands in your garage now. It has already left a mark on the floor.'));
    else if (ad.gone) body.push(say('Rang off. There will be another paper next Saturday.'));
    else {
      if (!book.motors.length && !shut) {
        const left = book.money - ad.ask;
        body.push(say(`${pounds(left)} left.` + (reserve ? ` Keep ${pounds(reserve)} for tests and entry.` : ''), left < reserve ? 'warning' : 'sumline'));
      }
      body.push(ad.seen ? (bad.length ? h('div', 'jobs', ...bad.map(f => h('div', '', h('span', '', FAULT[f].name), h('i', '', WEAR_WORD(ill(m, f))), h('b', '', pounds(book.price(m, f))), h('small', '', feelOf(m, f))))) : say('Looked underneath with a torch. Nothing. Really nothing.')) : say(lineOf(m.id).humble ? 'Nobody has looked underneath. The words are all there is to go by.' : 'Nobody has looked underneath. At this price somebody should.'),
        ad.seen && bad.length ? say(`${pounds(bad.reduce((n, f) => n + book.price(m, f), 0))} to put all of it right.`, 'sumline') : null, has.length ? say(`Came with ${has.map(x => SYSTEM[x].short).join(', ')}.`, 'dim') : say('No electronics. It does what it is told.', 'dim'));
    }
    return { body, buttons: this.presses(ad, i, shut) };
  }
  private presses(ad: Ad, i: number, shut: string | null): Press[] {
    const { sh, sh: { book } } = this, fee = lookFee(ad.ask); if (ad.gone) return [];
    return [shut === 'money' ? { label: `${pounds(ad.ask - book.money)} short`, act: () => {}, off: true } : shut === 'room' ? { label: 'The garage is full', act: () => {}, off: true } : { label: `Buy it, ${pounds(ad.ask)}`, sure: `Hand over ${pounds(ad.ask)}?`, act: () => { book.buy(i); sh.ctx.toast('A pleasure doing business'); this.said = null; this.redraw(); } },
      ...(ad.firm ? [] : [{ label: 'Make an offer', act: () => this.talk(this.round(Math.min(ad.ask * 0.85, Math.max(book.money, 5)))) }]),
      ...(ad.seen ? [] : [{ label: `Look underneath, ${pounds(fee)}`, off: book.money < fee, act: () => { const news = book.inspect(i); if (news) sh.ctx.toast(news.length ? `${capital(many(news.length, 'fault'))}, and a spider` : 'Clean as a whistle'); this.write(); } }])];
  }
  /** the slip again, with the marker still on it */
  private write(): void { this.card.fill(this.slip(this.ad!, this.index)); this.card.buttons.focus(this.card.buttons.count > 0); this.sh.changed(); }
  private talk(bid: number | null): void { this.bid = bid; this.write(); }
  private get step(): number { const { ask } = this.ad!; return ask < 400 ? 5 : ask < 2000 ? 25 : ask < 10000 ? 100 : 500; }
  private round(x: number): number { return Math.max(this.step, Math.round(x / this.step) * this.step); }
  private raise(dir: -1 | 1): void { if (this.bid === null) return; const top = Math.min(this.ad!.ask, this.sh.book.money); this.bid = Math.max(this.step, Math.min(top, this.bid + dir * this.step)); this.sh.ctx.host.sound('move'); this.card.body.querySelector('.bid b')!.textContent = pounds(this.bid); }
  private offer(): void {
    const { sh } = this, r = sh.book.offer(this.index, this.bid!); this.bid = null; if (r) { this.said = { week: sh.book.week, ad: this.index, text: r.said }; sh.ctx.host.sound(r.answer === 'insulted' ? 'penalty' : 'medal'); } this.redraw(); this.write();
  }
  /** on the telephone: the price is what left and right change */
  nav(input: NavInput): boolean {
    if (this.bid === null) return super.nav(input);
    if (input === 'left' || input === 'right') this.raise(input === 'left' ? -1 : 1); else if (input === 'ok') this.offer(); else if (input === 'back') { this.sh.ctx.host.sound('back'); this.talk(null); } return true;
  }
  /** nobody buys a car with one press: OK rings the owner up first */
  protected into(): void { this.card.into(true); }
  prompts(): PromptDef[] { return this.bid !== null ? foot({ left: 'Change', ok: 'Say it', back: 'Better not' }) : this.deep ? this.card.prompts() : foot({ up: 'Move', ok: this.card.buttons.count > 0 ? 'Ring up' : this.card.says(true) }); }
}
