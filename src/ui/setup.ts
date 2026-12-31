/** Tyres, springs and gears: three rows of pictures with one word each. A thumbs-up shows what the next road likes. */

import { CAR_SPEC, isTruck, TYRES, type CarId, type Fit, type Settings, type StageSpec, type TyreId } from '../contracts.ts';
import { quad } from '../shared/quads.ts';
import { suits, type Want } from '../shared/fit.ts';
import type { NavInput } from './types.ts';
import { Prompts, keyGlyph, pageHead, type Ctx, type Screen } from './core.ts';
import { css } from './css.ts';
import { clear, h, s, svg, toggle } from './dom.ts';
import { machineWord, whereabouts } from './format.ts';
import { INK, SIGNAL, thumb } from './glyphs.ts';

export const SETUP_CSS = css`
.foc-fit-tools { display: flex; align-items: center; }
.foc-fit-key { display: flex; align-items: center; gap: 5u; padding: 6u 14u; margin: -14u 24u -10u 0; border: var(--hairline) solid var(--hair); pointer-events: auto; }
.foc-fit-key:hover { border-color: var(--sig); }
.foc-fit-key > svg { width: 58u; height: 38u; }
.foc.compact .foc-fit-key > svg { width: 46u; height: 30u; }
.foc-setup .col { width: 960u; }
.foc-setup .title { margin-bottom: 14u; }
.foc-setup .next { display: flex; align-items: center; gap: 14u; height: 48u; margin-bottom: 26u; font: 500 28u/1 'FOC Cond', sans-serif; letter-spacing: .1em; text-transform: uppercase; }
.foc-setup .next b { font-weight: 600; color: var(--ink); }
.foc-setup .next span { color: var(--dim); }
.foc-got { display: flex; gap: 6u; margin-right: 6u; }
.foc-got .foc-thumb { width: 46u; height: 46u; opacity: .3; filter: grayscale(1); transform: scale(.86); transition: opacity .2s, filter .2s, transform .35s cubic-bezier(.3,2.2,.5,1); }
.foc-got .foc-thumb.on { opacity: 1; filter: none; transform: none; }
.foc-kit { position: relative; display: flex; align-items: center; padding: 0 0 0 26u; margin-bottom: 20u; }
.foc-kit::before { content: ''; position: absolute; left: 0; top: 4u; bottom: 4u; width: 7u; background: var(--sig); transform: scaleY(0); transition: transform .2s var(--ease); }
.foc-kit.is-focus::before { transform: none; }
.foc-kit .what { flex: none; width: 126u; font: 500 27u/1 'FOC Cond', sans-serif; letter-spacing: .1em; text-transform: uppercase; color: var(--dim); transition: color .15s; }
.foc-kit.is-focus .what { color: var(--ink); }
.foc-kit .tiles { display: flex; gap: 14u; }
.foc-tile { position: relative; width: 190u; height: 170u; pointer-events: auto; background: rgba(9,11,12,.62); border-radius: 8u; text-align: center; transition: background .15s, transform .2s var(--ease); }
.foc-tile::after { content: ''; position: absolute; inset: 0; border-radius: 8u; border: max(1.5px, 2u) solid rgba(243,240,232,.16); transition: border-color .15s; }
.foc-tile .pic { position: absolute; left: 0; right: 0; top: 10u; height: 110u; width: 100%; opacity: .66; transition: opacity .15s; }
.foc-tile b { position: absolute; left: 0; right: 0; bottom: 11u; font: 600 34u/1 'FOC Cond', sans-serif; letter-spacing: .05em; text-transform: uppercase; color: var(--dim); }
.foc-tile.on { background: rgba(20,23,25,.86); }
.foc-tile.on::after { border: max(3px, 5u) solid var(--ink); }
.foc-tile.on .pic { opacity: 1; }
.foc-tile.on b { color: var(--ink); }
.foc-kit.is-focus .foc-tile.on { transform: scale(1.045); }
.foc-kit.is-focus .foc-tile.on::after { border-color: var(--sig); }
.foc-tile .foc-thumb { position: absolute; right: -12u; top: -14u; width: 58u; height: 58u; z-index: 1; filter: drop-shadow(0 2u 6u rgba(0,0,0,.5)); }
.foc-setup .foc-note { margin-top: 2u; font-size: 31u; color: var(--ink); max-width: 940u; }
.foc.compact .foc-setup .col { width: 700u; }
.foc.compact .foc-setup .next { height: 32u; margin-bottom: 14u; font-size: 23u; }
.foc.compact .foc-got .foc-thumb { width: 32u; height: 32u; }
.foc.compact .foc-kit { margin-bottom: 8u; }
.foc.compact .foc-kit .what { width: 104u; font-size: 23u; letter-spacing: .08em; }
.foc.compact .foc-tile { width: 130u; height: 110u; }
.foc.compact .foc-tile .pic { top: 5u; height: 70u; }
.foc.compact .foc-tile b { font-size: 26u; bottom: 6u; }
.foc.compact .foc-tile .foc-thumb { width: 42u; height: 42u; right: -8u; top: -10u; }
.foc.compact .foc-setup .foc-note { font-size: 24u; margin-top: 0; }
`;

// ------------------------------------------------------------------------------------------------ the pictures, 206 x 118

/** the colour of a kind of tyre: on its picture, and as the ring on the car's own tyres */
export const TYRE_TONE: Record<TyreId, string> = { gravel: '#f08a24', road: '#e9e6dd', snow: '#58b7ff' };
export const n1 = (v: number) => (Math.round(v * 10) / 10).toString();
const poly = (pts: [number, number][]) => 'M' + pts.map(p => n1(p[0]) + ' ' + n1(p[1])).join('L') + 'Z';
export const path = (d: string, fill: string, extra: Record<string, string | number> = {}) => s('path', { d, fill, ...extra });
export const stroke = (d: string, tone: string, width: number, extra: Record<string, string | number> = {}) => s('path', { d, fill: 'none', stroke: tone, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra });

/** a wheel seen from the front quarter, standing on its own kind of road */
export function tyrePic(kind: TyreId, car?: CarId): SVGSVGElement {
  const truck = car && (isTruck(car) || car === 'moonster'), wide = car && quad(car), bike = car && CAR_SPEC[car].bike && !wide, farm = car === 'bull', chains = kind === 'snow' && (truck || farm);
  // the side of the tyre is an ellipse, the tread a band of the same ellipse moved to the right
  const W = wide ? 70 : truck || farm ? 54 : bike ? 30 : 44, rows = wide ? 2 : 3, X = 100 - W / 2, Y = 50, RX = 27, RY = 47, at = (u: number, a: number): [number, number] => [X + u * W + RX * Math.cos(a), Y + RY * Math.sin(a)], q = Math.PI / 180;
  const g = s('g');
  if (kind === 'gravel') { g.append(path('M12 96C40 90 70 93 103 92S170 91 194 97V112H12Z', '#8a5a34'));
    for (const [x, y, r] of [[26, 98, 5], [44, 104, 4], [58, 97, 3.5], [140, 97, 5.5], [158, 104, 4.5], [176, 99, 4], [122, 106, 3.5], [88, 107, 4], [188, 106, 3]]) g.append(s('ellipse', { cx: x, cy: y, rx: r * 1.35, ry: r, fill: '#c69c6d' })); }
  else if (kind === 'road') g.append(path('M12 93H194V112H12Z', '#4a4e52'), stroke('M22 104H48M64 104H90M106 104H132M148 104H174', '#f3f0e8', 4, { 'stroke-linecap': 'butt' }));
  else { g.append(path('M12 98C34 88 56 95 84 93S146 86 194 96V112H12Z', '#dfeefa')); for (const [x, y] of [[26, 20], [40, 48], [24, 72], [170, 18], [184, 44], [166, 68]]) g.append(stroke(`M${x - 6} ${y}H${x + 6}M${x - 3} ${y - 5.2}L${x + 3} ${y + 5.2}M${x + 3} ${y - 5.2}L${x - 3} ${y + 5.2}`, '#dfeefa', 2.2)); }
  const band: [number, number][] = []; for (let a = -90; a <= 90; a += 10) band.push(at(1, a * q)); for (let a = 90; a >= -90; a -= 10) band.push(at(0, a * q));
  g.append(path(poly(band), kind === 'road' ? '#34383b' : '#1b1d1f'), s('ellipse', { cx: X, cy: Y, rx: RX, ry: RY, fill: '#26292b' }));
  if (kind === 'road' && bike) {
    for (let a = -72; a <= 72; a += 24) for (const u of [.05, .95]) {
      const [x, y] = at(u, (a - 8) * q), [b, c] = at(u < .5 ? .42 : .58, a * q);
      g.append(stroke(`M${x} ${y}L${b} ${c}`, '#0f1112', 2.6));
    }
  } else if (kind === 'road') for (const u of truck ? [.19, .395, .605, .81] : [0.24, 0.5, 0.76]) { let d = ''; for (let a = -88; a <= 88; a += 11) { const p = at(u, a * q); d += (d ? 'L' : 'M') + n1(p[0]) + ' ' + n1(p[1]); } g.append(stroke(d, '#0f1112', 3.4, { 'stroke-linecap': 'butt' })); }
  else if (farm || car === 'moonster' && kind === 'gravel') {
    for (let a = -74; a <= 74; a += 24) for (const u of [0, 1]) g.append(path(poly([at(u, (a - 12) * q), at(.5, a * q), at(.5, (a + 9) * q), at(u, (a - 3) * q)]), '#60666a'));
  } else for (let r = 0; r < 12; r++) for (let c = 0; c < rows; c++) { const a0 = -90 + r * 15 + (c % 2 ? 7.5 : 0) + 2, a1 = Math.min(89, a0 + 10.5), u0 = c / rows + 0.035, u1 = (c + 1) / rows - 0.03; if (a0 > 84) continue;
    g.append(path(poly([at(u0, a0 * q), at(u1, a0 * q), at(u1, a1 * q), at(u0, a1 * q)]), kind === 'gravel' ? '#5b6165' : '#4b5257'));
    if (kind === 'snow' && !chains) for (const t of wide ? [.25, .75] : [.5]) { const p = at(u0 + t * (u1 - u0), (a0 + a1) / 2 * q); g.append(s('circle', { cx: n1(p[0]), cy: n1(p[1]), r: 2.5, fill: '#ffffff' })); } }
  g.append(s('ellipse', { cx: X, cy: Y, rx: RX * 0.84, ry: RY * 0.84, fill: 'none', stroke: TYRE_TONE[kind], 'stroke-width': 3.6 }), s('ellipse', { cx: X, cy: Y, rx: RX * 0.64, ry: RY * 0.64, fill: '#d9d5ca' }));
  if (chains) {
    g.append(s('ellipse', { cx: X, cy: Y, rx: RX * .94, ry: RY * .94, fill: 'none', stroke: '#dae0e5', 'stroke-width': 3, 'stroke-dasharray': '5 2' }));
    for (const a of [-70, -36, 0, 36, 70]) {
      const [x, y] = at(0, a * q);
      for (let i = 0; i < 7; i++) g.append(s('ellipse', { cx: n1(x + (i + .3) * W / 7), cy: n1(y), rx: 4.8, ry: i % 2 ? 1 : 2.6, stroke: '#f5f7fa', fill: 'none', 'stroke-width': 2 }));
    }
  }
  for (let i = 0; i < 5; i++) { const a = (i * 72 - 90 + 36) * q; g.append(s('ellipse', { cx: n1(X + Math.cos(a) * RX * 0.4), cy: n1(Y + Math.sin(a) * RY * 0.4), rx: 3.6, ry: 6.4, fill: '#26292b' })); }
  return svg('0 0 206 118', 'pic', g);
}

/** a mechanic with a headset, who takes care of it */
function teamPic(): SVGSVGElement {
  const g = s('g');
  g.append(path('M53 112C55 84 78 78 103 78S151 84 153 112Z', '#c8231d'), path('M92 78L103 92L114 78V70H92Z', '#e9c4a2'), s('ellipse', { cx: 103, cy: 50, rx: 24, ry: 28, fill: '#f0cfae' }),
    path('M77 44C76 20 90 10 103 10S130 20 129 44C112 37 94 37 77 44Z', '#c8231d'), path('M78 43C94 36 116 36 140 43C146 45 144 49 138 48C118 43 96 42 80 46Z', '#8f1712'),
    stroke('M76 50C74 20 88 5 103 5S132 20 130 50', '#26292b', 5), s('rect', { x: 69, y: 44, width: 13, height: 21, rx: 6, fill: '#26292b' }), s('rect', { x: 124, y: 44, width: 13, height: 21, rx: 6, fill: '#26292b' }),
    stroke('M75 64C76 74 84 77 92 73', '#26292b', 3.4), s('circle', { cx: 94, cy: 54, r: 2.9, fill: '#26292b' }), s('circle', { cx: 112, cy: 54, r: 2.9, fill: '#26292b' }), stroke('M95 65C99 69 107 69 111 65', '#26292b', 3),
    s('g', { transform: 'translate(103 100) scale(.15)' }, path('M0 -50L14.7 -15L52 -14L22 8L33 45L0 24L-33 45L-22 8L-52 -14L-14.7 -15Z', SIGNAL)));
  return svg('0 0 206 118', 'pic', g);
}

/** a coil between two plates: tall and thin, or short and fat, over the road it is good for */
function springPic(k: -1 | 0 | 1): SVGSVGElement {
  const tall = k < 0 ? 78 : k ? 48 : 62, wire = k < 0 ? 5 : k ? 11.5 : 8, half = k < 0 ? 33 : k ? 24 : 28, foot = 92, top = foot - tall, turns = 4, g = s('g'), X = 103;
  g.append(k < 0 ? path('M12 104C24 94 34 94 44 103S62 112 74 102S94 94 106 104S126 112 138 102S158 94 170 103S186 110 194 103V116H12Z', '#8a5a34') : k ? path('M12 101H194V116H12Z', '#4a4e52') : path('M12 103C40 99 70 104 103 101S166 99 194 103V116H12Z', '#6b6257'));
  const y = (i: number) => foot - 5 - (tall - 10) * i / turns, back: SVGElement[] = [], front: SVGElement[] = [];
  for (let i = 0; i < turns; i++) { back.push(stroke(`M${X + half} ${n1(y(i + 0.5))}L${X - half} ${n1(y(i + 1))}`, '#8e8872', wire)); front.push(stroke(`M${X - half} ${n1(y(i))}L${X + half} ${n1(y(i + 0.5))}`, SIGNAL, wire)); }
  g.append(...back, ...front, s('rect', { x: X - half - 12, y: foot - 5, width: half * 2 + 24, height: 9, rx: 3, fill: INK }), s('rect', { x: X - half - 12, y: top - 6, width: half * 2 + 24, height: 9, rx: 3, fill: INK }));
  if (k) g.append(stroke(k < 0 ? 'M158 26V74M147 37L158 25L169 37M147 63L158 75L169 63' : 'M150 58H172M150 68H172', INK, 5)); // it moves a lot; it hardly moves
  return svg('0 0 206 118', 'pic', g);
}

/** a road full of bends, one that runs straight to the horizon, or a gear wheel */
function gearPic(k: -1 | 0 | 1): SVGSVGElement {
  const g = s('g');
  if (!k) { const pts: string[] = []; for (let i = 0; i < 10; i++) for (const [o, r] of [[-0.29, 37], [-0.17, 47], [0.17, 47], [0.29, 37]]) { const a = (i + o) * Math.PI / 5; pts.push(n1(103 + Math.sin(a) * r) + ' ' + n1(59 - Math.cos(a) * r)); }
    g.append(path('M' + pts.join('L') + 'ZM103 42A17 17 0 1 0 103 76A17 17 0 1 0 103 42Z', INK, { 'fill-rule': 'evenodd' })); }
  else if (k < 0) g.append(stroke('M46 104C46 62 96 96 96 58S146 82 152 26', '#4a4e52', 26), stroke('M46 104C46 62 96 96 96 58S146 82 152 26', '#f3f0e8', 3.6, { 'stroke-dasharray': '10 9', 'stroke-linecap': 'butt' }), path('M152 6L168 28L136 28Z', SIGNAL));
  else g.append(path('M92 22H114L156 112H50Z', '#4a4e52'), stroke('M103 28V38M103 48V62M103 74V92M103 104V112', '#f3f0e8', 4, { 'stroke-linecap': 'butt' }), path('M103 2L119 24L87 24Z', SIGNAL), stroke('M34 40L20 62M44 66L28 92M172 40L186 62M162 66L178 92', INK, 5));
  return svg('0 0 206 118', 'pic', g);
}

// ------------------------------------------------------------------------------------------------ the page

interface Choice { word: string; note: string; farm?: string; truck?: string; wide?: string; pic: () => SVGSVGElement }
/** what is chosen here: the engine comes from the shop */
type Chosen = Omit<Fit, 'engine'>;
interface Kit { part: 'tyres' | 'springs' | 'gears'; what: string; all: Choice[]; get: (f: Chosen) => number; set: (f: Fit, i: number) => void; best: (want: Want) => number }
const three = (part: 'springs' | 'gears', what: string, all: Choice[]): Kit => ({ part, what, all, get: f => f[part] + 1, set: (f, i) => { f[part] = (i - 1) as -1 | 0 | 1; }, best: w => w[part] + 1 });
const KITS: Kit[] = [
  { part: 'tyres', what: 'Tyres', all: [
    { word: 'Team', note: 'The team picks the tyres for you.', pic: teamPic },
    { word: 'Gravel', note: 'Big blocks. They bite into stones and dirt.', farm: 'Big bars. They dig into soft ground.', wide: 'Soft, fat tyres. The blocks dig into the dirt.', pic: () => tyrePic('gravel') },
    { word: 'Road', note: 'Smooth. They stick to a hard road, even in the rain.', truck: 'Smooth ribs. The grooves let the rain out.', wide: 'Flat tread. Three grooves let the water out.', pic: () => tyrePic('road') },
    { word: 'Snow', note: 'Little steel spikes. They hold on to snow and ice.', farm: 'Steel chains. They hold on to snow and ice.', truck: 'Steel chains on every wheel for snow and ice.', wide: 'Two steel studs in each block. They grip the ice.', pic: () => tyrePic('snow') },
  ], get: f => (f.tyres === 'team' ? 0 : TYRES.indexOf(f.tyres) + 1), set: (f, i) => { f.tyres = i ? TYRES[i - 1]! : 'team'; }, best: w => TYRES.indexOf(w.tyres) + 1 },
  three('springs', 'Springs', [
    { word: 'Soft', note: 'The car can bounce. Good on a bumpy road.', pic: () => springPic(-1) },
    { word: 'Normal', note: 'A bit of both.', pic: () => springPic(0) },
    { word: 'Hard', note: 'The car sits low and flat. Good on a smooth road.', pic: () => springPic(1) },
  ]),
  three('gears', 'Gears', [
    { word: 'Bends', note: 'Short gears: quick out of every bend, but less top speed.', pic: () => gearPic(-1) },
    { word: 'Normal', note: 'A bit of both.', pic: () => gearPic(0) },
    { word: 'Fast', note: 'Long gears: slow to get going, then it flies.', pic: () => gearPic(1) },
  ]),
];

/** in a word or two, for a row in a list */
export function fitWords(f: Chosen): string {
  const words = KITS.map(k => ({ k, i: k.get(f) })).filter(({ k, i }) => k.part === 'tyres' ? i > 0 : i !== 1).map(({ k, i }) => k.all[i]!.word);
  return words.length ? words.join(' \u00b7 ') : 'Team';
}

/** as the road likes it. The team knows its tyres */
const likes = (kit: Kit, f: Chosen, want: Want): boolean => { const i = kit.get(f); return i === kit.best(want) || kit.part === 'tyres' && i === 0 || kit.part === 'gears' && !!want.geared && i === 1; };
/** how many of the three thumbs somebody has collected for this road */
export const thumbsFor = (f: Chosen, spec: StageSpec, x?: Settings): number => { const want = suits(spec, x?.car, x?.real); return KITS.filter(k => likes(k, f, want)).length; };
/** three thumbs to collect, `n` of them lit */
export function thumbRow(n: number, el: HTMLElement = h('div', 'foc-got', ...KITS.map(() => thumb(true)))): HTMLElement { [...el.children].forEach((t, i) => t.classList.toggle('on', i < n)); return el; }

/** One more button would fill the row on the results page. Keep the first press for driving. */
export class SetupKey {
  readonly el = h('button', 'foc-fit-key', h('span', ''), tyrePic('gravel'), springPic(0), gearPic(0));
  constructor(private ctx: Ctx) {
    this.el.type = 'button'; this.el.setAttribute('aria-label','Set up');
    this.el.addEventListener('click', () => ctx.press('tabL'));
  }
  refresh(): void { this.el.firstElementChild!.replaceChildren(keyGlyph(this.ctx,'tabL')); }
  open(road: StageSpec): void { this.ctx.host.sound('select'); this.ctx.consider(road); this.ctx.open('setup',true); }
}

export class SetupScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts;
  private rows: { el: HTMLElement; tiles: HTMLElement[] }[] = [];
  private next = h('div', 'next rise');
  private got = thumbRow(0);
  private note = h('p', 'foc-note rise');
  private index = 0;
  private want!: Want;
  constructor(private ctx: Ctx) {
    const list = h('div', '');
    KITS.forEach((kit, r) => {
      const tiles = kit.all.map((c, i) => {
        const b = h('button', 'foc-tile', c.pic(), h('b', '', c.word)); b.type = 'button';
        b.addEventListener('click', () => { this.focus(r, false); this.pick(i); });
        return b;
      });
      const el = h('div', 'foc-kit rise', h('div', 'what', kit.what), h('div', 'tiles', ...tiles)); el.style.setProperty('--i', String(r + 3));
      el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.focus(r, false); });
      this.rows.push({ el, tiles }); list.appendChild(el);
    });
    this.prompts = new Prompts(ctx); this.next.style.setProperty('--i', '2'); this.note.style.setProperty('--i', '7');
    this.el = h('div', 'foc-screen foc-page foc-setup', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead('Garage / Set up the car'), h('div', 'col', h('div', 'foc-h2 title rise', 'Set up the car'), this.next, list, this.note), this.prompts.el));
    this.refresh();
  }
  private fit(): Fit { const x = this.ctx.settings(); return x.cars[x.car].fit; }
  refresh(): void { this.prompts.set([{ nav: 'left', label: 'Change' }, { nav: 'ok', label: 'Done' }]); }
  enter(): void {
    const car = this.ctx.settings().car;
    this.el.querySelector('.title')!.textContent = this.el.querySelector('.where b')!.textContent = 'Set up the ' + machineWord(car).toLowerCase();
    TYRES.forEach((kind, i) => this.rows[0].tiles[i + 1].firstElementChild!.replaceWith(tyrePic(kind, car)));
    const spec = this.ctx.mind(); this.ctx.consider(spec); this.want = suits(spec, this.ctx.settings().car, this.ctx.settings().real); clear(this.next); // the car in the hall wears the team's tyres for this road
    this.next.append(this.got, h('span', '', 'for'), h('b', '', spec.name), h('span', '', whereabouts(spec)));
    this.focus(this.index, false);
  }
  leave(): void { this.ctx.host.fitting?.(null); }
  private focus(r: number, sound = true): void {
    r = (r + KITS.length) % KITS.length;
    if (sound && r !== this.index) this.ctx.host.sound('move');
    this.index = r; this.ctx.host.fitting?.(KITS[r]!.part); this.draw();
  }
  private pick(i: number): void {
    const kit = KITS[this.index]!, n = kit.all.length; i = (i + n) % n; if (i === kit.get(this.fit())) return;
    const before = thumbsFor(this.fit(), this.ctx.mind(), this.ctx.settings());
    this.ctx.change(x => { kit.set(x.cars[x.car].fit, i); }); if (kit.part === 'tyres') this.ctx.insist(this.want.tyres);
    this.ctx.host.sound(before < KITS.length && thumbsFor(this.fit(), this.ctx.mind(), this.ctx.settings()) === KITS.length ? 'go' : 'move'); this.draw();
  }
  private draw(): void {
    const f = this.fit(); thumbRow(thumbsFor(f, this.ctx.mind(), this.ctx.settings()), this.got);
    KITS.forEach((kit, r) => {
      const { el, tiles } = this.rows[r]!, now = kit.get(f), best = kit.best(this.want); toggle(el, 'is-focus', r === this.index);
      tiles.forEach((t, i) => {
        toggle(t, 'on', i === now); const sign = i === best ? 'up' : kit.part === 'tyres' && i > 0 && i === now ? 'down' : '';
        if ((t.dataset.sign ?? '') !== sign) { t.dataset.sign = sign; t.querySelector('.foc-thumb')?.remove(); if (sign) t.appendChild(thumb(sign === 'up')); }
      });
    });
    const kit = KITS[this.index]!; this.note.textContent = this.word(kit.all[kit.get(f)]!);
  }
  private word({ note, farm, truck, wide }: Choice): string { const car = this.ctx.settings().car; if (this.want.geared && KITS[this.index]!.part === 'gears' && !this.fit().gears) return 'The team picks the gears for you.'; return wide && quad(car) ? wide : car === 'moonster' ? truck ?? farm ?? note : car === 'bull' && farm ? farm : truck && isTruck(car) ? truck : note; }
  says(): string[] { const kit = KITS[this.index]!, now = kit.all[kit.get(this.fit())]!; return [kit.what, now.word, this.word(now)]; }
  nav(input: NavInput): void {
    const now = KITS[this.index]!.get(this.fit());
    if (input === 'up') this.focus(this.index - 1);
    else if (input === 'down') this.focus(this.index + 1);
    else if (input === 'left') this.pick(now - 1);
    else if (input === 'right') this.pick(now + 1);
    else if (input === 'ok' || input === 'back' || input === 'start') { this.ctx.host.sound(input === 'back' ? 'back' : 'select'); this.ctx.back(); }
  }
}
