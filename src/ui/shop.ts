/** What coins buy: engines, horns and precious paint. Pictures with one word each, like the page for the set-up; whatever is in reach can be tried first. */

import { CAR_SPEC, HORN_KINDS, METAL_PAINT, metalOf, type HornKind, type Settings } from '../contracts.ts';
import { PRICE, WON, type Thing } from '../shared/prizes.ts';
import type { NavInput } from './types.ts';
import { Prompts, pageHead, type Ctx, type Screen } from './core.ts';
import { PurseTag } from './cups.ts';
import { css } from './css.ts';
import { h, s, svg, toggle } from './dom.ts';
import { coins } from './format.ts';
import { INK, SIGNAL, coin } from './glyphs.ts';
import { n1, path, stroke } from './setup.ts';

export const SHOP_CSS = css`
.foc-shop .col { width: 1090u; }
.foc-shop .title { margin-bottom: 40u; }
.foc-shop .foc-kit { margin-bottom: 34u; }
.foc-shop .foc-tile { width: 148u; height: 176u; }
.foc-shop .foc-tile .pic { top: 12u; height: 104u; }
.foc-shop .foc-tile b { font-size: 30u; letter-spacing: .03em; }
.foc-shop .foc-kit .tiles { gap: 12u; }
.foc-shop .foc-kit.is-focus .foc-tile.on:not(.at) { transform: none; } .foc-shop .foc-kit.is-focus .foc-tile.on:not(.at)::after { border-color: var(--ink); }
.foc-shop .foc-tile.at::after { border: max(3px, 5u) solid var(--sig); }
.foc-shop .foc-tile.at { transform: scale(1.045); }
.foc-shop .foc-tile.at .pic { opacity: 1; } .foc-shop .foc-tile.at b { color: var(--ink); }
.foc-shop .foc-kit:not(.is-focus) .foc-tile.at { transform: none; }
.foc-tile .price { position: absolute; right: -8u; top: -16u; z-index: 1; display: flex; align-items: center; gap: 5u; height: 44u; padding: 0 12u 0 5u; border-radius: 22u; background: #14181a; border: max(1.5px, 2u) solid rgba(255,201,60,.55); font: 600 32u/1 'FOC Cond', sans-serif; color: #fff3c9; }
.foc-tile .price .foc-coin { width: 32u; height: 32u; }
.foc-shop .foc-note { font-size: 36u; margin-top: 6u; max-width: none; }
.foc-shop .foc-note.no { color: #ffb0a6; }
.foc.compact .foc-shop .col { width: 760u; } .foc.compact .foc-shop .foc-kit { margin-bottom: 17u; } .foc.compact .foc-shop .foc-kit:first-of-type { margin-top: 14u; }
.foc.compact .foc-shop .foc-tile { width: 102u; height: 112u; } .foc.compact .foc-shop .foc-tile .pic { height: 66u; top: 8u; } .foc.compact .foc-shop .foc-tile b { font-size: 21u; }
.foc.compact .foc-tile .price { height: 32u; font-size: 23u; top: -13u; } .foc.compact .foc-tile .price .foc-coin { width: 23u; height: 23u; } .foc.compact .foc-shop .foc-note { font-size: 25u; }
`;

// ------------------------------------------------------------------------------------------------ the pictures, 206 x 118

const dot = (cx: number, cy: number, r: number, fill: string, ry = r) => s('ellipse', { cx, cy, rx: r, ry, fill });
const pic = (...kids: SVGElement[]) => svg('16 0 178 118', 'pic', ...kids);
const flame = (x: number, y: number, k: number) => s('g', { transform: `translate(${x} ${y}) scale(${k})` }, path('M-13 0C-27 -18 -9 -30 -9 -52C7 -42 9 -34 10 -26C14 -30 14 -34 14 -38C27 -22 27 -8 15 0Z', '#ff7a1f'), path('M-6 0C-13 -10 -3 -16 -2 -28C7 -20 14 -10 8 0Z', '#ffd84a'));

/** an engine; stronger ones spit fire, and the strongest is not quite an engine any more */
function enginePic(level: number): SVGSVGElement {
  if (level === 3) return pic(s('g', { transform: 'translate(103 60) rotate(38)' }, s('g', { transform: 'translate(0 38) rotate(180)' }, flame(0, 0, 0.72)), path('M0 -58C20 -40 21 0 14 34H-14C-21 0 -20 -40 0 -58Z', INK), path('M0 -58C10 -49 15 -38 17 -27H-17C-15 -38 -10 -49 0 -58Z', '#d8392c'), path('M-16 6L-34 34L-13 30ZM16 6L34 34L13 30Z', '#d8392c'), dot(0, -8, 8.5, '#58b7ff'), s('circle', { cx: 0, cy: -8, r: 8.5, fill: 'none', stroke: '#26292b', 'stroke-width': 3.5 }), path('M-12 34H12V41H-12Z', '#8e959b')));
  const g = s('g'); for (let i = 0; i < level; i++) g.append(flame(level === 1 ? 103 : 78 + i * 50, 38, level === 1 ? 0.62 : 0.56));
  g.append(path('M56 48H150V100H56Z', '#8e959b'), path('M62 32H144V50H62Z', '#c9cdd1'), path('M150 58H164V92H150Z', '#6d747a'), path('M64 100H142V110H64Z', '#4c5257'));
  for (let i = 0; i < 4; i++) g.append(path(`M${66 + i * 20} 25H${78 + i * 20}V34H${66 + i * 20}Z`, '#6d747a'), stroke(`M${72 + i * 20} 60V86`, '#6d747a', 5));
  g.append(dot(48, 82, 18, '#26292b'), dot(48, 82, 11, '#c9cdd1'), dot(48, 82, 3.5, '#26292b'), dot(48, 46, 11, '#26292b'), dot(48, 46, 5.5, '#c9cdd1'), stroke('M30 82L37 46M66 82L59 46', '#26292b', 3.6));
  return pic(g);
}

function hornPic(kind: HornKind): SVGSVGElement {
  switch (kind) {
    case 'duck': return pic(path('M40 72C34 60 40 58 52 62C60 66 74 66 86 60L130 66C154 70 152 104 122 108H78C54 108 44 92 40 72Z', '#ffd21f'), dot(128, 42, 27, '#ffd21f'), path('M150 36C166 34 178 40 180 47C170 54 158 54 148 50Z', '#ff8a1f'), dot(134, 34, 4.6, '#26292b'), dot(135.6, 32.4, 1.5, '#fff'), stroke('M74 80C86 90 104 90 114 78', '#e0a800', 5));
    case 'cow': return pic(stroke('M66 26C54 22 52 12 56 6M140 26C152 22 154 12 150 6', '#e9d9b0', 8), path('M58 34C40 26 30 34 32 42C38 52 52 52 62 48ZM148 34C166 26 176 34 174 42C168 52 154 52 144 48Z', '#3a3230'), path('M64 24C84 14 122 14 142 24C150 48 142 76 134 88H72C64 76 56 48 64 24Z', '#f6f3ec'), path('M64 24C74 19 88 17 98 17C100 40 88 58 64 58C60 46 60 34 64 24Z', '#3a3230'), dot(103, 92, 36, '#f2a9ae', 23), dot(90, 90, 5, '#8c4a50', 6.5), dot(116, 90, 5, '#8c4a50', 6.5), dot(82, 46, 5.6, '#fff'), dot(124, 46, 5.6, '#26292b'), dot(83, 47, 2.8, '#26292b'), stroke('M92 105C99 109 107 109 114 105', '#8c4a50', 3));
    case 'train': return pic(path('M24 34H76V86H24Z', '#c8231d'), path('M18 24H82V36H18Z', '#26292b'), path('M34 44H64V64H34Z', '#bfe3ff'), path('M76 50H156C168 50 172 60 172 68V86H76Z', '#2f7d4a'), path('M136 50V28H130V18H158V28H152V50Z', '#26292b'), path('M98 50C98 38 114 38 114 50Z', '#ffc93c'), path('M172 86L190 104H160V86Z', '#4c5257'), dot(44, 94, 16, '#26292b'), dot(92, 96, 14, '#26292b'), dot(136, 96, 14, '#26292b'), dot(44, 94, 6, '#ffc93c'), dot(92, 96, 5, '#ffc93c'), dot(136, 96, 5, '#ffc93c'), dot(172, 62, 6, '#ffef9e'), dot(160, 9, 9, '#cfd4d8', 7), dot(176, 3, 11, '#cfd4d8', 8));
    case 'bells': return pic(...[[72, 74, -12], [134, 74, 12]].flatMap(([x, y, a]) => [s('g', { transform: `translate(${x} ${y}) rotate(${a})` }, dot(0, 0, 33, '#ffc93c'), path('M-33 -3A33 33 0 0 0 33 -3L33 5A33 33 0 0 1 -33 5Z', '#b97a1b'), path('M-3 2H3V24H-3Z', '#5b3a0c'), dot(0, 26, 6.5, '#5b3a0c'), stroke('M-21 -14C-16 -22 -10 -25 -4 -26', '#fff6cf', 5))]), path('M103 34C84 10 62 16 66 32C68 44 88 42 103 34C122 10 144 16 140 32C138 44 118 42 103 34Z', '#d8392c'), dot(103, 34, 9, '#a3221a'), stroke('M96 42L84 60M110 42L122 60', '#d8392c', 8));
    case 'whoopee': return pic(path('M52 64C52 40 76 28 100 28C128 28 146 42 148 58L172 50L174 80L148 72C146 92 128 104 100 104C74 104 52 90 52 64Z', '#ee6f8e'), stroke('M66 58C72 46 84 40 96 39', '#ffc2cf', 6), path('M78 62H122M78 76H122', 'none', { stroke: '#a93a57', 'stroke-width': 6, 'stroke-linecap': 'round' }), dot(187, 58, 6, '#cfe8a8'), dot(192, 72, 8, '#cfe8a8'), dot(186, 86, 5, '#cfe8a8'));
    default: return pic(stroke('M52 46V72H78L112 98V20L78 46Z', INK, 7), stroke('M130 42A24 24 0 0 1 130 76M146 26A46 46 0 0 1 146 92', SIGNAL, 7));
  }
}

/** a tin of paint with a brush; 0: the colours the car had at first */
function paintPic(i: number): SVGSVGElement {
  const tone = i ? METAL_PAINT[i - 1]! : '#c8231d', lit = ['#ff8a72', '#fff3b8', '#ffffff', '#ffd2ab'][i]!, g = s('g');
  g.append(path('M58 40H128V104C128 112 58 112 58 104Z', '#aeb5bb'), path('M58 56H128V88H58Z', tone), dot(93, 40, 35, '#d6dbdf', 11), dot(93, 40, 29, tone, 8), path('M66 41C64 52 66 66 71 66S76 54 75 47Z', tone), path('M60 60H72V84H60Z', lit, { 'fill-opacity': 0.6 }), stroke('M58 42C60 6 126 6 128 42', '#8e959b', 3.4));
  g.append(s('g', { transform: 'translate(152 66) rotate(20)' }, path('M-7 -56H7V-14H-7Z', '#8a5a34'), path('M-13 -14H13V6H-13Z', '#c9cdd1'), path('M-13 6H13C15 24 8 40 0 46C-10 40 -15 24 -13 6Z', tone), path('M-7 10H-2V34C-6 28 -8 20 -7 10Z', lit, { 'fill-opacity': 0.7 })));
  if (i) for (const [x, y, r] of [[34, 30, 9], [178, 24, 7], [30, 84, 6]]) g.append(path(`M${x} ${y - r}L${n1(x + r * 0.24)} ${n1(y - r * 0.24)}L${x + r} ${y}L${n1(x + r * 0.24)} ${n1(y + r * 0.24)}L${x} ${y + r}L${n1(x - r * 0.24)} ${n1(y + r * 0.24)}L${x - r} ${y}L${n1(x - r * 0.24)} ${n1(y - r * 0.24)}Z`, lit));
  return pic(g);
}

// ------------------------------------------------------------------------------------------------ the shelves

interface Shelf {
  what: string;
  all: { word: string; note: string; pic: () => SVGSVGElement }[];
  /** what has to be bought for it; null: free */ thing: (i: number, x: Settings) => Thing | null;
  get: (x: Settings) => number; set: (x: Settings, i: number) => void;
  /** can be seen on the car before it is paid for */ shows?: boolean;
  /** how many of them there are for this car, when not all */ only?: (x: Settings) => number;
}
const golden = (x: Settings) => CAR_SPEC[x.car].paint !== 'colours';
const SHELVES: Shelf[] = [
  { what: 'Engine', all: [
    { word: 'Normal', note: 'The engine the car was born with.', pic: () => enginePic(0) },
    { word: 'Strong', note: 'More push.', pic: () => enginePic(1) },
    { word: 'Super', note: 'A lot more push!', pic: () => enginePic(2) },
    { word: 'Rocket', note: 'Hold on tight!', pic: () => enginePic(3) },
  ], only: x => (WON.has(`engine:${x.car}:1`) ? 1 : 4), thing: (i, x) => (i ? `engine:${x.car}:${i as 1 | 2 | 3}` : null), get: x => x.cars[x.car].fit.engine, set: (x, i) => { x.cars[x.car].fit.engine = i as 0 | 1 | 2 | 3; } },
  { what: 'Horn', all: ([['own', 'Normal', 'The car\u2019s own horn.'], ['duck', 'Duck', 'Quack, quack, quack!'], ['cow', 'Cow', 'Moo!'], ['train', 'Train', 'Here comes the train!'], ['bells', 'Jingle', 'Jingle all the way!'], ['whoopee', 'Whoopee', 'Excuse me!']] as const).map(([kind, word, note]) => ({ word, note, pic: () => hornPic(kind) })),
    thing: i => (i ? `horn:${HORN_KINDS[i]!}` : null), get: x => HORN_KINDS.indexOf(x.horn), set: (x, i) => { x.horn = HORN_KINDS[i]!; } },
  { what: 'Paint', all: [
    { word: 'Normal', note: 'Your own colours.', pic: () => paintPic(0) },
    { word: 'Gold', note: 'Real gold, for every car!', pic: () => paintPic(1) },
    { word: 'Silver', note: 'Bright silver, for every car.', pic: () => paintPic(2) },
    { word: 'Bronze', note: 'Warm bronze, for every car.', pic: () => paintPic(3) },
  ], thing: i => (i ? `paint:${(i - 1) as 0 | 1 | 2}` : null), shows: true,
    get: x => (golden(x) ? -1 : metalOf(x.cars[x.car].paint.primary) + 1),
    set: (x, i) => { const { paint, plain } = x.cars[x.car]; if (!golden(x) && (i || metalOf(paint.primary) >= 0)) paint.primary = i ? METAL_PAINT[i - 1]! : plain; } },
];

export class ShopScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts;
  private purse: PurseTag;
  private rows: { el: HTMLElement; tiles: HTMLElement[] }[] = [];
  private note = h('p', 'foc-note rise');
  private index = 0;
  /** where the finger is in each row, and what is really on the car */
  private at = [0, 0, 0]; private paint = '';
  constructor(private ctx: Ctx) {
    const list = h('div', '');
    SHELVES.forEach((shelf, r) => {
      const tiles = shelf.all.map((c, i) => {
        const b = h('button', 'foc-tile', c.pic(), h('b', '', c.word)); b.type = 'button';
        // the first touch shows it, the second one buys it
        b.addEventListener('click', () => { if (this.index === r && this.at[r] === i) this.take(); else { this.focus(r, false); this.move(i); } });
        return b;
      });
      const el = h('div', 'foc-kit rise', h('div', 'what', shelf.what), h('div', 'tiles', ...tiles)); el.style.setProperty('--i', String(r + 2));
      this.rows.push({ el, tiles }); list.appendChild(el);
    });
    this.prompts = new Prompts(ctx); this.purse = new PurseTag(ctx); this.note.style.setProperty('--i', '6');
    this.el = h('div', 'foc-screen foc-page foc-setup foc-shop', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead('Main menu / Shop', this.purse.el), h('div', 'col', h('div', 'foc-h2 title rise', 'Shop'), list, this.note), this.prompts.el));
    this.refresh();
  }
  private thing(r: number, i: number): Thing | null { return SHELVES[r]!.thing(i, this.ctx.settings()); }
  private mine(r: number, i: number): boolean { const t = this.thing(r, i); return !t || this.ctx.host.purse.has(t); }
  refresh(): void { this.prompts.set([{ nav: 'ok', label: 'Take it' }, { nav: 'left', label: 'Move' }, { nav: 'tabR', label: 'Stickers' }, { nav: 'back', label: 'Done' }]); }
  enter(): void { if (this.paint) this.putBack(); const x = this.ctx.settings(); this.paint = x.cars[x.car].paint.primary; this.at = SHELVES.map(q => Math.max(0, q.get(x))); this.purse.update(); this.focus(this.index, false); }
  /** nothing leaves the shop that has not been paid for */
  private putBack(): void { const x = this.ctx.settings(); if (x.cars[x.car].paint.primary !== this.paint) this.ctx.change(q => { q.cars[q.car].paint.primary = this.paint; }); }
  leave(): void { this.putBack(); this.paint = ''; }

  private focus(r: number, sound = true): void {
    r = (r + SHELVES.length) % SHELVES.length;
    if (r !== this.index) { this.putBack(); this.at[this.index] = Math.max(0, SHELVES[this.index]!.get(this.ctx.settings())); if (sound) this.ctx.host.sound('move'); }
    this.index = r; this.draw();
  }
  private move(i: number): void {
    const r = this.index, shelf = SHELVES[r]!, n = shelf.only?.(this.ctx.settings()) ?? shelf.all.length; i = (i + n) % n; this.at[r] = i;
    const mine = this.mine(r, i);
    if (mine || shelf.shows) this.ctx.change(x => shelf.set(x, i));
    if (mine) this.keep();
    if (shelf.what === 'Horn') this.ctx.host.honk?.(HORN_KINDS[i]); else this.ctx.host.sound('move');
    this.draw();
  }
  private keep(): void { const x = this.ctx.settings(); this.paint = x.cars[x.car].paint.primary; }
  private take(): void {
    const r = this.index, i = this.at[r]!, thing = this.thing(r, i), { purse, sound } = this.ctx.host, shelf = SHELVES[r]!;
    if (!thing || purse.has(thing)) { this.move(i); return; }
    if (!purse.buy(thing)) { sound.call(this.ctx.host, 'penalty'); this.draw(true); return; }
    this.ctx.change(x => shelf.set(x, i)); this.keep(); sound.call(this.ctx.host, 'coin'); this.purse.update();
    if (shelf.what === 'Horn') setTimeout(() => this.ctx.host.honk?.(HORN_KINDS[i]), 450);
    this.draw();
  }
  /** a horn says itself what it is */
  says(): string[] { const shelf = SHELVES[this.index]!, { word, note } = shelf.all[this.at[this.index]!]!; return shelf.what === 'Horn' ? [shelf.what] : [shelf.what, word, this.poor ? 'You need more coins!' : note]; }
  private poor = false;
  private draw(poor = false): void {
    this.poor = poor;
    const x = this.ctx.settings(), { purse } = this.ctx.host;
    SHELVES.forEach((shelf, r) => {
      const { el, tiles } = this.rows[r]!, now = shelf.shows ? (golden(x) ? -1 : metalOf(this.paint) + 1) : shelf.get(x); toggle(el, 'is-focus', r === this.index);
      const n = shelf.only?.(x) ?? tiles.length; tiles.forEach((t, i) => {
        t.style.display = i < n ? '' : 'none'; if (i >= n) return;
        toggle(t, 'on', i === now); toggle(t, 'at', r === this.index && i === this.at[r]);
        const price = this.mine(r, i) ? 0 : PRICE.get(this.thing(r, i)!)!; if ((t.dataset.price ?? '0') === String(price)) return;
        t.dataset.price = String(price); t.querySelector('.price')?.remove(); if (price) t.appendChild(h('span', 'price', coin(), String(price)));
      });
    });
    const r = this.index, i = this.at[r]!, shelf = SHELVES[r]!, price = this.mine(r, i) ? 0 : PRICE.get(this.thing(r, i)!)!, lack = price - purse.coins;
    toggle(this.note, 'no', poor);
    this.note.textContent = shelf.what === 'Paint' && golden(x) && !price ? 'This car shines already. All the others can wear it.' : shelf.only?.(x) === 1 ? 'There is no stronger engine than this one.' : !price ? shelf.all[i]!.note : `${shelf.all[i]!.note} ` + (lack > 0 ? `It costs ${coins(price)}. You need ${lack} more.` : `It costs ${coins(price)}.`);
  }
  nav(input: NavInput): void {
    if (input === 'up') this.focus(this.index - 1);
    else if (input === 'down') this.focus(this.index + 1);
    else if (input === 'left') this.move(this.at[this.index]! - 1);
    else if (input === 'right') this.move(this.at[this.index]! + 1);
    else if (input === 'ok') this.take();
    else if (input === 'tabR') { this.ctx.host.sound('select'); this.ctx.open('stickers', true); }
    else if (input === 'back' || input === 'start') { this.ctx.host.sound('back'); this.ctx.back(); }
  }
}
