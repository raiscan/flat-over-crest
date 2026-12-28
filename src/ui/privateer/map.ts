/** The programme at the left and the relief on the bench share one set of destinations. */
import { AHEAD } from '../../shared/privateer/calendar.ts';
import { CUPS, SILVER, nextRound, region } from '../../shared/privateer/events.ts';
import { MAKERS, carsOf, crest } from '../../shared/privateer/makers.ts';
import { listPrice, quote } from '../../shared/privateer/paper.ts';
import { GREEN, SURVEY, LANDS, clubAt, neighbour, offset, sites, type Direction, type Isle, type Point, type Spot } from '../../shared/privateer/world.ts';
import { height } from '../../gfx/atlas/relief.ts';
import { CLASS_COLOUR, pole, type Lens, type Visit } from '../../gfx/atlas/visit.ts';
import type { PlaceId } from '../../contracts.ts';
import { PLACE_NAME } from '../format.ts';
import type { PromptDef } from '../core.ts';
import type { NavInput } from '../types.ts';
import { css } from '../css.ts';
import { h, clear, toggle } from '../dom.ts';
import { emblem, icon } from '../glyphs.ts';
import { Desk } from './desk.ts';
import { Rows, listed, pounds, signed, type Page, type Line, type Row, type Shell } from './kit.ts';
import { programme } from './programme.ts';

const name = (id: Isle) => id === 'village' ? 'The village' : id === 'mainland' ? 'Stavewick' : PLACE_NAME[id];
const short = { paper: 'Paper', garage: 'Garage', tuner: 'Tuning', bank: 'Bank', frost: 'Mr Frost', cups: 'Cups', club: 'Licences' };
const BACK = { left: 'right', right: 'left', up: 'down', down: 'up' };
interface Label { at: Point; y: number; spot: Spot; el: HTMLElement; far: boolean; x: number; top: number; half: number; show: boolean }
const WHEN = ['This weekend', 'Next weekend', 'In two weeks', 'In three weeks'];

export class MapPage implements Page, Visit {
  private rows: Rows; private desk: Desk; private later = 0;
  private signs = h('div', 'pv-signs'); private labels: Label[] = [];
  private note = h('div', 'pv-ticket'); private mood = h('p', 'pv-mood');
  private walk = h('button', 'pv-explore');
  private fold = h('button', 'pv-fold', icon('left'));
  private more = h('button', 'pv-more', 'More', icon('down'));
  private next = ''; private lens?: Lens; private came?: { from: Spot; key: Direction };
  readonly el: HTMLElement;
  spots: Spot[] = []; focus?: Spot; near = false; won: Point[] = []; car?: string;
  constructor(private sh: Shell) {
    this.desk = new Desk(sh);
    this.rows = new Rows(sh.ctx, { focus: l => this.highlight(l), ok: l => l.ok?.() }, true);
    this.walk.type = 'button'; this.walk.addEventListener('click', () => this.explore(!this.near));
    this.fold.type = 'button'; this.fold.setAttribute('aria-label', 'Back to the list');
    this.fold.addEventListener('click', () => this.explore(false));
    const box = this.rows.el, edge = () => { this.more.hidden = box.scrollTop + box.clientHeight >= box.scrollHeight - 3; };
    this.more.type = 'button'; this.more.addEventListener('click', () => { box.scrollBy({ top: box.clientHeight * 0.69, behavior: 'smooth' }); sh.ctx.host.sound('move'); });
    box.addEventListener('scroll', edge, { passive: true });
    const lid = h('div', 'pv-lid', h('div', '', emblem(), h('b', '', 'The world map'), h('span', '', 'Village Motor Club')));
    const surface = h('div', 'pv-surface');
    surface.addEventListener('click', e => this.pick(e.clientX, e.clientY));
    this.el = h('div', 'pv-page pv-map', lid, surface, this.signs, this.rows.el, this.more, this.note, this.walk, this.mood);
  }
  /** One short line in the programme, the whole note when we go there. */
  private line(spot: Spot): Line {
    const { sh, later } = this, { book } = sh, { land, id, flag } = spot;
    if (flag) {
      const route = flag.roads.map(r => PLACE_NAME[r.place]).filter((p, i, a) => p !== a[i - 1]);
      const badge = h('b', 'pv-class', flag.cls.name); badge.style.backgroundColor = '#' + CLASS_COLOUR[flag.cls.id].toString(16).padStart(6, '0');
      return { id, k: flag.name, cls: 'race', v: badge, note: `${route.join(' · ')}   /   ${pounds(flag.entry)} in, ${pounds(flag.first)} first`, ok: () => sh.go('calendar', later + '/' + id) };
    }
    if (spot.kind === 'dealer') {
      const maker = MAKERS.find(m => m.name === id)!, prices = carsOf(maker).map(c => {
        const old = quote(c, true, book.seed, book.week);
        return old && !book.gone(old) ? Math.min(old.price, listPrice(c)) : listPrice(c);
      });
      return { id, k: id, note: name(land), v: prices.length ? 'from ' + pounds(Math.min(...prices)) : '', ok: () => sh.go('dealer', id) };
    }
    if (spot.kind === 'region' && region(land)) {
      const s = book.cabinet[land];
      return { id, k: name(land), note: SILVER[land][0], v: s?.won ? 'Won' : 'Round ' + (1 + nextRound(s)), ok: () => sh.go('cups', land) };
    }
    return { id, k: PLACE_NAME[id as PlaceId], note: name(land) + ' · Rallycross', ok: () => sh.go('cups', 'cross') };
  }
  private draw(row: string) {
    const { sh, desk, later } = this, { book } = sh, w = book.weekend(later), tip = desk.next();
    this.spots = sites(w); this.won = CUPS.filter(region).filter(c => book.cabinet[c]?.won).map(clubAt);
    if (book.cabinet.cross?.won) this.won.push(GREEN.cups);
    this.car = book.motor?.paint.primary;
    this.next = tip.tab === 'paper' || tip.tab === 'garage' || tip.tab === 'tuner' ? tip.tab : tip.tab === 'calendar' ? tip.row! : tip.row === 'round' ? 'frost' : 'club';
    const meet = this.spots.filter(s => s.flag), group = (kind: Spot['kind']) => this.spots.filter(s => s.kind === kind).map(s => this.line(s));
    this.makeLabels();
    const turn = (dir: number) => { this.later = (later + AHEAD + dir) % AHEAD; this.draw('week'); };
    const rows: Row[] = [
      { id: 'next', cls: 'big', k: tip.k, note: tip.note, ok: () => sh.go(tip.tab, tip.row) },
      { id: 'week', cls: 'date', k: WHEN[later], v: 'Week ' + w.week, turn, ok: () => sh.go('calendar', later + '/') },
      ...meet.map(s => this.line(s)), { head: 'In the village' }, ...desk.home(),
      { id: 'shelf', k: 'Album and accounts', ok: () => sh.go('shelf') },
      { id: 'opening', k: 'Play the opening', ok: () => sh.ctx.host.privateer.opening?.() },
      { head: 'Lately' }, ...book.diary.slice(-4).reverse().map((d, i) => ({ id: 'note' + i, k: d.text, cls: 'log', note: 'Week ' + d.week, v: d.sum ? signed(d.sum) : '', ok: () => sh.go('bank') })),
      { head: 'Regional cups' }, ...group('region'), { head: 'Circuits' }, ...group('circuit'), { head: 'Dealers' }, ...group('dealer'), desk.over,
    ];
    this.mood.textContent = book.noPicture ? 'The map is out of order. Reload before driving.' : desk.mood;
    this.rows.set(rows); this.rows.at(row); this.more.hidden = this.rows.el.scrollTop + this.rows.el.clientHeight >= this.rows.el.scrollHeight - 3;
  }
  private makeLabels() {
    clear(this.signs); this.labels = [];
    const add = (spot: Spot, text: string, at: Point, y: number, far: boolean, cls: string) => {
      const el = h('button', 'pv-tag ' + cls, text);
      if (!far && spot.kind === 'dealer') el.prepend(crest(MAKERS.find(m => m.name === spot.id)!));
      if (far && spot.land === 'mainland') el.appendChild(h('small', '', MAKERS.filter(m => m.home === 'mainland').map(m => m.name).join(' · ')));
      el.type = 'button';
      el.addEventListener('click', () => {
        if (this.near && this.focus === spot) { this.sh.ctx.host.sound('select'); this.rows.line?.ok?.(); }
        else this.explore(true, spot);
      });
      this.signs.appendChild(el); this.labels.push({ spot, el, at, y, far, x: 0, top: 0, half: 0, show: false });
    };
    for (const land of LANDS) {
      const spot = this.spots.find(s => s.land === land && (land === 'village' ? s.id === 'club' : land === 'mainland' ? s.kind === 'dealer' : s.kind === 'region'))!;
      if (spot) add(spot, name(land), offset(land, land === 'lava' ? 0.57 : 0, SURVEY[land][3] * 0.93), 0.04, true, 'plaque');
    }
    for (const s of this.spots) {
      const { flag, at, kind, land } = s;
      if (flag) add(s, flag.kind === 'sprint' ? 'Sprint' : flag.kind === 'cross' ? 'RX' : flag.name, [at[0] + 0.24, at[1]], pole(s) + 0.48, false, 'flag');
      else add(s, kind === 'dealer' ? s.id : kind === 'region' ? 'Cup' : kind === 'circuit' ? 'RX' : short[kind as keyof typeof short], [at[0], at[1] + (kind === 'dealer' ? 0 : 0.33)], height(land, ...at) + (kind === 'dealer' ? 0.74 : -0.05), false, 'door');
    }
  }
  /** A finger may land on the building instead of the sign. */
  private pick(x: number, y: number) {
    const lens = this.lens; if (!lens) return;
    let best = lens.unit * (this.near ? 96 : 57), found: Spot | undefined;
    for (const s of this.spots) {
      const h = height(s.land, ...s.at) + 0.19, d = Math.hypot(x - innerWidth * lens.X(s.at, h), y - innerHeight * lens.Y(s.at, h));
      if (d < best) { best = d; found = s; }
    }
    if (found) this.explore(true, found);
  }
  project(lens: Lens) {
    this.lens = lens; toggle(this.el, 'painted', true);
    const { compact, unit } = lens, left = (compact ? 404 : 564) * unit, high = (compact ? 151 : 222) * unit;
    const gap = (compact ? 34 : 41) * unit, low = innerHeight - (compact ? 97 : 120) * unit;
    for (let i = 0; i < this.labels.length; i++) {
      const l = this.labels[i]; if (!l.show) continue;
      const { el, at, y } = l, x = lens.X(at, y) * innerWidth, top = lens.Y(at, y) * innerHeight;
      const hidden = this.near && (x < left || x > innerWidth || top < high - gap || top > low + gap);
      toggle(el, 'beyond', hidden); if (hidden) { l.half = 0; continue; }
      // Make room for two clubs on the same land. Do not read back layout during the glide.
      const two = l.far && l.spot.land === 'mainland', crest = !l.far && l.spot.kind === 'dealer';
      l.half = ((two ? 14 : el.textContent!.length) * (compact ? 5.5 : 6.4) + (compact ? 12 : 19) + (crest ? 14 : 0)) * unit;
      l.x = Math.max(left + l.half, Math.min(x, innerWidth - 10 * unit - l.half));
      // Leave the lower right corner clear for the button, including the brass rim of the label.
      const floor = l.x + l.half > innerWidth - unit * (compact ? 235 : 310) ? low - 37 * unit : low;
      // Try both ways. Passing a second sign may put us back over the first.
      let up = Math.max(high, Math.min(top, floor)), down = up;
      for (let j = 0; j < i; j++) {
        const t = this.labels[j];
        if (!t.show || !t.half || Math.abs(l.x - t.x) >= l.half + t.half) continue;
        const room = gap + (two || (t.far && t.spot.land === 'mainland') ? 13 * unit : 0);
        if (Math.abs(up - t.top) < room - 0.1) { up = t.top - room; j = -1; }
        if (Math.abs(down - t.top) < room - 0.1) { down = t.top + room; j = -1; }
      }
      l.top = up >= high && (down > floor || top - up <= down - top) ? up : Math.min(down, floor);
      el.style.transform = `translate(${l.x.toFixed(1)}px,${l.top.toFixed(1)}px) translate(-50%,-50%)`;
    }
  }
  private highlight(l: Line) {
    const id = l.id === 'next' ? this.next : l.id === 'shelf' ? 'cups' : l.id.startsWith('note') ? 'bank' : l.id;
    const spot = this.focus = this.spots.find(s => s.id === id), { near } = this;
    for (const label of this.labels) {
      const { spot: s, el, far } = label;
      toggle(el, 'chosen', far ? s === spot && s.kind === 'region' : s === spot);
      toggle(el, 'visible', label.show = far ? !near : near ? s.land === spot?.land : !!s.flag || s === spot && s.kind !== 'region');
    }
    toggle(this.el, 'close', near);
    this.walk.replaceChildren(icon(near ? 'left' : 'right'), h('span', '', near ? 'Whole map' : 'Explore'));
    if (near && spot) {
      const { flag, kind, land } = spot, button = h('button', 'pv-press is-focus', flag ? 'See the entry' : kind === 'dealer' ? 'To the dealers' : kind === 'region' || kind === 'circuit' ? 'See the cup' : 'Go in');
      button.type = 'button'; button.addEventListener('click', () => { this.sh.ctx.host.sound('select'); l.ok?.(); });
      const more = flag ? listed(flag.roads.map(s => s.name)) : kind === 'dealer' ? MAKERS.find(m => m.name === id)?.line : kind === 'region' && region(land) ? SILVER[land][2] : '';
      const heading = h('div', 'pv-place', this.fold, h('small', '', flag ? flag.cls.name + ' · ' + WHEN[this.later] : name(land)));
      this.note.replaceChildren(heading, h('b', '', l.k), h('p', '', l.note, typeof l.v === 'string' && l.v ? ' · ' + l.v : ''), flag?.kind === 'cross' ? programme(this.sh.book, flag.cls, this.sh.book.week + this.later) : h('em', '', more), button); this.note.scrollTop = 0;
    }
    else clear(this.note);
    this.sh.changed();
  }
  private explore(near: boolean, spot = this.focus) {
    this.near = near; this.came = undefined; this.sh.ctx.host.sound(near ? 'move' : 'back');
    this.rows.at(spot?.id ?? 'club');
  }
  enter(row?: string) { if (this.sh.book.noPicture) { toggle(this.el, 'painted', false); this.lens = undefined; } this.near = false; this.later = 0; this.draw(row ?? this.rows.line?.id ?? 'next'); }
  nav(input: NavInput): boolean {
    if (this.near) {
      if (input === 'back' || input === 'start') { this.explore(false); return true; }
      if (input === 'up' || input === 'down' || input === 'left' || input === 'right') {
        const from = this.focus!, to = this.came && BACK[this.came.key] === input ? this.came.from : neighbour(this.spots, from, input);
        if (from !== to) { this.came = { from, key: input }; this.sh.ctx.host.sound('move'); this.rows.at(to.id); }
        return true;
      }
    } else if (input === 'right' && this.rows.line?.id !== 'week') { this.explore(true); return true; }
    if (input === 'ok') this.sh.ctx.host.sound('select');
    return this.rows.nav(input);
  }
  prompts(): PromptDef[] {
    return [{ nav: 'ok', label: 'Go', only: 'keys' }, ...(this.near ? [{ nav: 'up', label: 'Move' }, { nav: 'back', label: 'List', only: 'keys' }] as const : this.rows.line?.id === 'week' ? [{ nav: 'left', label: 'Weekend', only: 'keys' }] as const : [{ nav: 'right', label: 'Explore', only: 'keys' }] as const)];
  }
}

export const MAP_CSS = css`
.foc-priv.foc-screen[data-tab=map] > .foc-shade {
  background: linear-gradient(180deg,rgba(13,13,12,.96),rgba(10,11,11,.73) 14%,transparent 24%,transparent 88%,rgba(8,9,9,.65)),
    linear-gradient(90deg,rgba(8,11,12,.97),rgba(10,13,14,.92) 480u,rgba(11,13,13,.76) 540u,transparent 660u);
}
.pv-map { --sheet: 448u; } .pv-surface { position:absolute; inset: 0 0 0 var(--sheet); }
.pv-map .pv-rows { width: var(--sheet); bottom: 98u; padding-bottom: 47u; }
.pv-map .pv-row { padding: 11u 14u; min-height: 65u; }
.pv-map .pv-row .k { font: 600 31u/1.04 'FOC Cond',sans-serif; }
.pv-map .pv-row small { color: rgba(255,252,234,.78); }
.pv-map .pv-row .v { font-size: 23u; padding-left: 7u; }
.pv-map .pv-row.big { border: 0; background: #f3ead1; color: #211f19; padding: 17u 23u; margin-bottom: 12u; box-shadow: inset 0 -3u 0 #baa786; }
.pv-map .pv-row.big .k { font-size: 41u; color: inherit; } .pv-map .pv-row.big small { color: #5c513e; font-size: 23u; line-height: 1.17; }
.pv-map .pv-row.big.is-focus { background: var(--sig); } .pv-map .pv-row.big.is-focus small { color: #3b2c0d; }
.pv-map .pv-row.date { padding: 5u 4u 6u 14u; } .pv-map .date .k { text-transform: uppercase; letter-spacing: .09em; font-size: 24u; color: var(--gold); }
.pv-map .pv-row .chev { opacity: .93; } .pv-map .pv-head { padding-left: 14u; padding-top: 28u; color: var(--gold); }
.pv-map .race .v { align-self: flex-start; }
.pv-map .pv-class { font-size: 18u; color: white; text-shadow: 0 1u 3u #000; font-weight: 600; padding: 4u 9u; }
.pv-map .pv-row.log .k { font: 400 23u/1.2 'FOC Text',sans-serif; }
.pv-mood { position: absolute; bottom: 0; left: 14u; width: calc(var(--sheet) - 14u); font: italic 22u/1.22 Georgia,serif; color: #eadab1; }
.pv-more { position: absolute; left: 12u; bottom: 74u; color: var(--gold); display: flex; align-items: center; gap: 8u; text-transform: uppercase; font: 600 20u/1 'FOC Cond',sans-serif; letter-spacing: .14em; }
.pv-more .foc-ico { width: 18u; height: 18u; } .pv-more[hidden], .pv-map.close .pv-more { display: none; }
.pv-more::before { content: ''; position: absolute; inset: -8u -16u; }
.pv-lid { position: absolute; pointer-events: none; inset: 32u 0 36u calc(var(--sheet) + 68u); display: grid; place-items: center; background: radial-gradient(ellipse at 37% 37%, #ce8a4936, #130c09bb), repeating-linear-gradient(3deg,#513822,#52311d 4u,#603d26 7u,#52321d 9u); border: 14u solid #62371f; box-shadow: inset 0 0 0 3u #dbb574,inset 0 0 45u #080403e0,0 15u 36u #0007; transition: opacity .46s var(--ease); }
.pv-lid > div { display: flex; flex-direction: column; text-transform: uppercase; align-items: center; gap: 13u; letter-spacing: .16em; color: #f6dda3; font: 600 24u/1 'FOC Cond',sans-serif; text-shadow: 0 3u 2u #211308; }
.pv-lid b { font-size: 57u; } .pv-lid .foc-emblem { width: 61u; height: 61u; }
.pv-map.painted .pv-lid { opacity: 0; }
.pv-signs { opacity: 0; transition: opacity .28s ease .12s; position: absolute; left: calc(-1 * var(--pad-x)); top: calc(-1 * var(--pad-y) - 156u); width: 100vw; height: 100vh; pointer-events: none; }
.pv-map.painted .pv-signs { opacity: 1; } .pv-map:not(.painted) .pv-tag { pointer-events: none; }
.pv-tag svg { display: inline-block; width: 21u; height: 21u; margin-right: 7u; vertical-align: -3u; }
.pv-tag small { display: block; margin-top: 3u; border-top: 1u solid #613d1e88; font-size: 17u; padding-top: 3u; letter-spacing: .08em; }
.pv-tag { position: absolute; top: 0; left: 0; pointer-events: auto; display: none; color: #241808; background: linear-gradient(157deg,#d8a655,#f7dd8e 49%,#dbaf58); border: 1.5u solid #61401a; border-radius: 4u; padding: 4u 13u; box-shadow: 0 2u 0 #6b3e1c, 2u 5u 6u #0007; font: 600 22u/1.04 'FOC Cond',sans-serif; letter-spacing: .035em; white-space: nowrap; }
.pv-tag::before { content: ''; position: absolute; inset: -14u -6u; }
.pv-tag.visible:not(.beyond) { display: block; } .pv-tag.visible.flag:not(.chosen) { background: #902623; color: #fff8e7; border-color: #480f08; text-transform: uppercase; }
.pv-tag.door { background: #222928; color: var(--paper); border-color: #fffa; }
.pv-tag.chosen, .pv-tag:hover { color: #1c1509; background: var(--sig); border-color: #412707; outline: 3u solid #fff6d9; z-index: 1; }
.pv-tag.chosen::after { content: ''; position: absolute; left: 50%; bottom: 100%; border: 10u solid transparent; border-bottom-color: #fff6d9; margin-left: -10u; }
.foc:has(.foc-priv.is-in[data-tab=map]) .foc-toast { right: calc(var(--pad-x) + 248u); }
.pv-explore { position: absolute; right: 0; bottom: -62u; display: flex; align-items: center; gap: 10u; padding: 12u 24u; border: 2u solid #e0b470; background: #15150ded; font: 600 26u/1 'FOC Cond',sans-serif; text-transform: uppercase; letter-spacing: .08em; }
.pv-explore .foc-ico { width: 24u; height: 24u; color: var(--sig); }
.pv-explore:hover { color: var(--sig); }
.pv-ticket { display: none; } .pv-map.close .pv-ticket { display: block; max-height: calc(100% - 99u); overflow-y: auto; touch-action: pan-y; position: absolute; top: 0; left: 0; padding: 26u; width: var(--sheet); color: #252018; background: linear-gradient(105deg,#f3ecd7,#ded3b7); box-shadow: 3u 9u 21u #0007; border-top: 7u solid var(--sig); }
.pv-place { display: flex; align-items: center; gap: 13u; }
.pv-fold { width: 49u; height: 49u; flex: none; display: grid; place-items: center; background: #33271a; color: #fff2cf; position: relative; }
.pv-fold::before { content: ''; position: absolute; inset: -12u; }
.pv-fold .foc-ico { width: 27u; height: 27u; }
.pv-fold:hover { background: var(--sig); color: #15110a; }
.pv-ticket small { font: 600 24u/1 'FOC Cond',sans-serif; letter-spacing: .08em; text-transform: uppercase; color: #993223; }
.pv-ticket b { display: block; margin: 12u 0; font: 600 50u/1 'FOC Cond',sans-serif; } .pv-ticket p { font-size: 26u; }
.pv-ticket em { display: block; margin-top: 12u; font: italic 24u/1.3 Georgia,serif; } .pv-ticket .pv-press { margin-top: 22u; }
.pv-map.close .pv-rows { visibility: hidden; } .pv-map.close .pv-mood { bottom: 22u; }
.foc.compact .foc-priv[data-tab=map] > .foc-shade { background: linear-gradient(180deg, #090909ef, #0d0d0bc9 18%, transparent 31%, transparent 84%, #0008),linear-gradient(90deg, #090909ee 360u,transparent 448u); }
.foc.compact .pv-explore { bottom: -52u; font-size: 22u; padding: 8u 14u; } .foc.compact .pv-map { --sheet: 324u; } .foc.compact .pv-map .pv-rows { width: var(--sheet); bottom: 23u; }
.foc.compact .pv-more { bottom: 0; font-size: 18u; } .foc.compact .pv-tag small { font-size: 15u; }
.foc.compact .pv-signs { top: calc(-1 * var(--pad-y) - 106u); } .foc.compact .pv-mood { display: none; }
.foc.compact .pv-map .pv-row { padding: 8u 10u; min-height: 48u; }
.foc.compact .pv-map .pv-row .k { font-size: 25u; } .foc.compact .pv-map .pv-row .k small { font-size: 19u; }
.foc.compact .pv-map .pv-row.date .k { font-size: 20u; } .foc.compact .pv-map .pv-row .v { font-size: 20u; }
.foc.compact .pv-map .pv-row.big .k { font-size: 31u; } .foc.compact .pv-tag { font-size: 19u; padding: 4u 7u; }
.foc.compact .pv-map.close .pv-ticket { max-height: 100%; padding: 15u; } .foc.compact .pv-ticket b { font-size: 35u; margin: 8u 0; } .foc.compact .pv-ticket small { font-size: 19u; } .foc.compact .pv-ticket .pv-press { margin-top: 13u; } .foc.compact .pv-ticket em, .foc.compact .pv-ticket p { font-size: 21u; }
`;
