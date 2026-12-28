/** What is stuck on the car: fifteen sets, a picture and one word each, and a golden one for a car that has earned it. Every one shows itself on the car at once; what is not paid for comes off again at the door. */

import { CAR_SPEC, METAL_PAINT, WRAPS, liveryOf, type Settings, type WrapId } from '../contracts.ts';
import { PRICE, type Thing } from '../shared/prizes.ts';
import { classOf } from '../shared/dust.ts';
import { HERO, LONGS, SCATTERED, cutOut, isScattered, sharkEye, tones, type Pen, type RGB, type Tone } from '../shared/stickers.ts';
import type { NavInput } from './types.ts';
import { Prompts, pageHead, type Ctx, type Screen } from './core.ts';
import { PurseTag } from './cups.ts';
import { css } from './css.ts';
import { h, toggle } from './dom.ts';
import { coins } from './format.ts';
import { coin } from './glyphs.ts';

export const STICKERS_CSS = css`
.foc-stickers .col { width: 1060u; }
.foc-stickers .title { margin: 0 0 36u; }
.foc-stickers .grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 20u 16u; }
.foc-stickers .grid.six { grid-template-columns: repeat(6, 1fr); }
.foc-stickers .foc-tile { width: auto; height: 180u; }
.foc-stickers .foc-tile .pic { top: 7u; height: 122u; object-fit: contain; opacity: .82; }
.foc-stickers .foc-tile.on:not(.at) { transform: none; }
.foc-stickers .foc-tile.at { transform: scale(1.06); z-index: 1; } .foc-stickers .foc-tile.at::after { border: max(3px, 5u) solid var(--sig); }
.foc-stickers .foc-tile.at .pic { opacity: 1; } .foc-stickers .foc-tile.at b { color: var(--ink); }
.foc-stickers .foc-note { font-size: 36u; margin-top: 24u; min-height: 0; color: var(--ink); max-width: 1060u; } .foc-stickers .foc-note.no { color: #ffb0a6; }
.foc.compact .foc-stickers .col { width: 730u; } .foc.compact .foc-stickers .title { margin-bottom: 20u; }
.foc.compact .foc-stickers .grid { gap: 14u 12u; } .foc.compact .foc-stickers .foc-tile { height: 116u; } .foc.compact .foc-stickers .foc-tile .pic { top: 4u; height: 80u; } .foc.compact .foc-stickers .foc-tile b { font-size: 24u; bottom: 6u; }
.foc.compact .foc-stickers .foc-note { font-size: 25u; margin-top: 12u; min-height: 0; }
`;

const SAYS: Record<WrapId, [word: string, note: string]> = {
  none: ['None', 'Clean paint, nothing on it.'], stripes: ['Stripes', 'Everybody knows that stripes are faster.'], bands: ['Bands', 'Like a real works team.'], flag: ['Flag', 'So fast that the flag flies away!'], tartan: ['Tartan', 'Woven in your own colours.'],
  flames: ['Flames', 'Careful, hot!'], stars: ['Stars', 'Because you are one.'], bananas: ['Bananas', 'Do not slip!'], poo: ['Poo', 'Hold your nose, everybody!'], dinos: ['Dinos', 'Roooaaar!'],
  shark: ['Shark', 'It eats rally cars for breakfast.'], zebra: ['Zebra', 'Very hard to find in a herd of zebras.'], rainbow: ['Rainbow', 'All the colours at once.'], football: ['Football', 'Goooal!'], eyes: ['Eyes', 'They are looking at you.'], dust: ['Dust', 'You have been all the way through the desert!'], gold: ['Gold', 'Gold on every road. This car has earned it!'],
};
export const wrapWord = (id: WrapId): string => SAYS[id][0];
const thingOf = (id: WrapId): Thing | null => (PRICE.has(`wrap:${id}`) ? `wrap:${id}` : null);

// ------------------------------------------------------------------------------------------------ the pictures, 200 x 134

const W = 200, H = 134;
/** the player's three colours as the sets on the car use them: src/gfx/carmodel.ts */
function coloursOf(x: Settings): [string, string, string] {
  const l = liveryOf(x), kind = CAR_SPEC[x.car].paint, of = kind === 'colours' ? [l.primary, l.secondary, l.accent] : kind === 'gold' ? [METAL_PAINT[0], l.secondary, l.accent] : [0, 1, 2].map(i => METAL_PAINT[(x.metal + i) % 3]!);
  const tone = (c: string): Tone => { const n = parseInt(c.slice(1), 16) || 0; return { rgb: [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2) as RGB, shine: 0 }; }, [a, b, c] = of.map(tone);
  return tones(a!, b!, c!).map(t => `rgb(${t.rgb.map(v => Math.round(v ** (1 / 2.2) * 255)).join()})`) as [string, string, string];
}
const BODY = 'M7 88C6 72 11 65 24 62L63 54L88 31Q92 27 99 27H138Q145 27 149 31L170 53L188 56Q195 57 195 64V88Q195 96 187 96H172A21 21 0 0 0 130 96H71A21 21 0 0 0 29 96H15Q8 96 7 88Z';
const put = (c: Pen, d: string, tone: string) => { c.fillStyle = tone; c.fill(new Path2D(d)); }, bent = (c: Pen, d: string, tone: string, width: number) => { c.strokeStyle = tone; c.lineWidth = width; c.stroke(new Path2D(d)); };
/** a little car from the side; `paint` puts the pattern on its body */
function side(c: Pen, body: string, paint: (c: Pen) => void): void {
  c.translate(10, 9); c.scale(0.9, 0.9); put(c, 'M168 58L176 38H198V45H181L178 58Z', body); put(c, BODY, body); c.save(); c.clip(new Path2D(BODY)); paint(c); put(c, 'M0 88H200V100H0Z', 'rgba(0,0,0,.22)'); c.restore();
  put(c, 'M75 54L94 36Q97 33 102 33H118V54ZM124 33H137Q141 33 144 36L160 54H124Z', '#1a2024'); put(c, 'M8 69L30 63L27 72L8 76Z', '#e9f3fb');
  for (const x of [50, 151]) { c.beginPath(); c.arc(x, 97, 17.5, 0, 7); c.fillStyle = '#17191b'; c.fill(); c.beginPath(); c.arc(x, 97, 9.5, 0, 7); c.fillStyle = '#c9cdd1'; c.fill(); c.beginPath(); c.arc(x, 97, 3.4, 0, 7); c.fillStyle = '#4c5257'; c.fill(); }
}
/** and one from above: that is where the two wide stripes are */
function above(c: Pen, [a, b, d]: readonly string[]): void {
  c.translate(12, 8); c.scale(0.88, 0.88); const roof = 'M22 24Q100 14 178 22Q192 24 193 40V94Q192 110 178 112Q100 120 22 110Q7 107 7 67Q7 27 22 24Z'; put(c, roof, a!); c.save(); c.clip(new Path2D(roof)); put(c, 'M0 42H200V62H0ZM0 72H200V92H0Z', b!); put(c, 'M0 35H200V38.5H0ZM0 95.5H200V99H0Z', d!); c.restore();
  put(c, 'M62 30Q52 67 62 104L84 97Q79 67 84 37ZM160 34Q166 67 160 100L142 95Q146 67 142 39ZM86 27L138 29L134 34H93ZM86 107L138 105L134 100H93Z', '#1a2024');
}
const PATTERN: Partial<Record<WrapId, (c: Pen, colours: readonly string[]) => void>> = {
  none: (c, [a]) => side(c, a!, () => {}), stripes: above,
  bands: (c, [a, b, d]) => side(c, a!, () => { for (const [k, tone, thin] of [[0, b, 1], [1, d, 1], [2, d, 0.55]] as const) { c.globalAlpha = thin; bent(c, `M0 ${104 - k * 15}C74 ${103 - k * 15} 104 ${63 - k * 15} 204 ${58 - k * 15}`, tone!, 12.5); } c.globalAlpha = 1; }),
  flag: (c, [a, b, d]) => side(c, a!, () => { for (let i = 0; i < 20; i++) for (let k = 0; k < 9; k++) { const gone = (i - 6) / 13, r = Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1; if ((i + k) % 2 || r < gone) continue; const s = 10.4 * (1 - 0.45 * Math.max(0, gone)); c.fillStyle = r > 0.8 && gone > 0 ? d! : b!; c.fillRect(i * 10 + (10 - s) / 2, 22 + k * 10 + (10 - s) / 2 - i * 0.6, s, s); } }),
  tartan: (c, [a, b, d]) => side(c, a!, () => { for (const [tone, at, wide, thick] of [[b, 0, 17, 0.62], [d, 18.5, 7, 0.9]] as const) { c.globalAlpha = thick; c.fillStyle = tone!; for (let i = 0; i < 6; i++) { c.fillRect(i * 37 + 12 + at - wide / 2, 0, wide, H); c.fillRect(0, i * 37 + 0 + at - wide / 2, W, wide); } } c.globalAlpha = 1; }),
  zebra: c => side(c, '#f8f5ec', () => { for (let i = 0; i < 13; i++) { const x = i * 17 - 6, w = 4 + i * 7 % 5, k = i * 5 % 7 - 3; put(c, `M${x} 20C${x + 12 + k} 44 ${x - 6} 62 ${x + 5 + k} ${84 + k * 3}L${x + 9 + k} ${84 + k * 3}C${x + 4 + w} 62 ${x + 20 + k} 44 ${x + 5 + w} 20Z`, '#1d1a19'); } }),
  rainbow: c => side(c, '#803aa8', () => ['#de2a26', '#f67e1c', '#fccc28', '#46ac46', '#28a0d6', '#304ebe', '#803aa8'].forEach((tone, i) => { const x = 4 + i * 28; put(c, `M${x - (i ? 0 : 30)} 100L${x + 24 - (i ? 0 : 30)} 20H240V100Z`, tone); })),
  flames: (c, [a]) => side(c, a!, () => { c.save(); c.translate(-14, 20); c.scale(0.55, 0.92); LONGS.flames(c); c.restore(); }),
  shark: c => { c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); c.translate(4, -44); c.scale(1.36, 1.98); c.save(); c.beginPath(); c.rect(0, 36, 150, 46); c.clip(); LONGS.shark(c); c.restore(); c.restore(); c.drawImage(cutOut(sharkEye, 260), 38, -30, 104, 104); },
};
/** the same drawings as on the car */
function picture(id: WrapId, colours: readonly string[], on: HTMLCanvasElement): void {
  const c = on.getContext('2d')!; if (typeof OffscreenCanvas === 'undefined') return; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round';
  if (!isScattered(id)) { PATTERN[id]!(c, colours); return; }
  // the giant in the middle, and two of those that go between
  const all = SCATTERED[id], hero = HERO[id], [a, b] = all.map((_, i) => i).filter(i => i !== hero); for (const [i, x, y, size, turn] of [[a!, 33, 88, 68, -14], [b!, 167, 88, 68, 13], [hero, 100, 65, 130, 0]] as const) { c.save(); c.translate(x, y); c.rotate(turn * Math.PI / 180); c.drawImage(cutOut(all[i]!, size * 2), -size / 2, -size / 2, size, size); c.restore(); }
}

// ------------------------------------------------------------------------------------------------ the page

export class StickersScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts;
  private purse: PurseTag;
  private tiles: { el: HTMLElement; pic: HTMLCanvasElement }[];
  private note = h('p', 'foc-note rise');
  private at = 0; private colours = '';
  /** what this car may choose from, and how many stand in a row */ private sets: readonly WrapId[] = WRAPS; private row = 5; private grid: HTMLElement;
  /** what the player came with or took since; null: nobody is on this page */
  private kept: WrapId | null = null;
  constructor(private ctx: Ctx) {
    this.tiles = WRAPS.map(id => {
      const pic = h('canvas', 'pic'), el = h('button', 'foc-tile', pic, h('b', '', wrapWord(id))); pic.width = W * 2; pic.height = H * 2; el.type = 'button';
      // the first touch shows it, the second one buys it
      el.addEventListener('click', () => { const i = this.sets.indexOf(id); if (this.at === i) this.take(); else this.move(i); }); return { el, pic };
    });
    const grid = this.grid = h('div', 'grid rise', ...this.tiles.map(t => t.el)); grid.style.setProperty('--i', '2'); this.note.style.setProperty('--i', '4');
    this.prompts = new Prompts(ctx); this.purse = new PurseTag(ctx);
    this.el = h('div', 'foc-screen foc-page foc-setup foc-stickers', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead('Garage / Stickers', this.purse.el), h('div', 'col', h('div', 'foc-h2 title rise', 'Stickers'), grid, this.note), this.prompts.el));
    this.refresh();
  }
  private now(): WrapId { const x = this.ctx.settings(); return x.cars[x.car].wrap; }
  private price(id: WrapId): number { const t = thingOf(id); return !t || this.ctx.host.purse.has(t) ? 0 : PRICE.get(t)!; }
  private wear(id: WrapId): void { if (this.now() !== id) this.ctx.change(x => { x.cars[x.car].wrap = id; }); }
  refresh(): void { this.prompts.set([{ nav: 'ok', label: 'Take it' }, { nav: 'left', label: 'Move' }, { nav: 'back', label: 'Done' }]); }
  enter(): void {
    this.leave(); this.ctx.host.doors?.(false); const { car } = this.ctx.settings(), { medals, dust } = this.ctx.host, earned = { gold: !!medals?.golden(car), dust: !!dust?.arrived[classOf(car)] }; this.sets = WRAPS.filter(id => earned[id as 'gold'] !== false); this.row = this.sets.length > 15 ? 6 : 5; toggle(this.grid, 'six', this.row > 5); this.tiles.forEach(({ el }, i) => { el.style.display = this.sets.includes(WRAPS[i]!) ? '' : 'none'; });
    this.kept = this.now(); this.at = Math.max(0, this.sets.indexOf(this.kept)); this.purse.update();
    const colours = coloursOf(this.ctx.settings()); if (this.colours !== colours.join()) { this.colours = colours.join(); this.tiles.forEach((t, i) => picture(WRAPS[i]!, colours, t.pic)); }
    this.draw();
  }
  /** what the car leaves with: nothing that has not been paid for */
  private stays(): WrapId { const id = this.now(); return this.kept && this.price(id) ? this.kept : id; }
  leave(): void { if (this.kept) this.wear(this.stays()); this.kept = null; }
  private move(i: number): void {
    const n = this.sets.length; this.at = (i + n) % n; const id = this.sets[this.at]!; this.wear(id); this.ctx.host.sound('move'); this.draw();
  }
  private take(): void {
    const id = this.sets[this.at]!, { host } = this.ctx; if (!this.price(id)) { this.kept = id; host.sound('select'); this.draw(); return; }
    if (!host.purse.buy(thingOf(id)!)) { host.sound('penalty'); this.draw(true); return; }
    this.kept = id; this.wear(id); host.sound('coin'); this.purse.update(); this.draw();
  }
  says(): string[] { const [word, note] = SAYS[this.sets[this.at]!]; return [word, this.poor ? 'You need more coins!' : note]; }
  private poor = false;
  private draw(poor = false): void {
    this.poor = poor; const stays = this.stays();
    this.tiles.forEach(({ el }, i) => {
      toggle(el, 'on', WRAPS[i] === stays); toggle(el, 'at', WRAPS[i] === this.sets[this.at]); const price = this.price(WRAPS[i]!); if ((el.dataset.price ?? '0') === String(price)) return;
      el.dataset.price = String(price); el.querySelector('.price')?.remove(); if (price) el.appendChild(h('span', 'price', coin(), String(price)));
    });
    const id = this.sets[this.at]!, price = this.price(id), lack = price - this.ctx.host.purse.coins; toggle(this.note, 'no', poor);
    this.note.textContent = SAYS[id][1] + (!price ? '' : lack > 0 ? ` It costs ${coins(price)}. You need ${lack} more.` : ` It costs ${coins(price)}.`);
  }
  nav(input: NavInput): void {
    if (input === 'up') this.move(this.at - this.row);
    else if (input === 'down') this.move(this.at + this.row);
    else if (input === 'left') this.move(this.at - 1);
    else if (input === 'right') this.move(this.at + 1);
    else if (input === 'ok') this.take();
    else if (input === 'back' || input === 'start') { this.ctx.host.sound('back'); this.ctx.back(); }
  }
}
