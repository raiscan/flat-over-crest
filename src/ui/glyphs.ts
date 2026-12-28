/**
 * Every drawn sign of the interface: the pace-note symbols, the logotype, the small icons and the button prompts.
 * All of it is inline SVG built from numbers, so it stays sharp from a phone to a 4K television.
 */

import type { CarId, NoteMod, PaceNote } from '../contracts.ts';
import type { WeatherIcon } from './format.ts';
import { s, svg } from './dom.ts';

// ------------------------------------------------------------------------------------------------ pace notes

/** How much to slow down, as a colour a child knows from traffic lights. */
export const TONE = { go: '#5fdc7c', easy: '#ffd21f', slow: '#ff9420', stop: '#ff4a3d', info: '#f3f0e8', water: '#6cc6ff' } as const;

export function gradeTone(grade: number): string {
  return grade >= 5 ? TONE.go : grade === 4 ? TONE.easy : grade === 3 ? TONE.slow : TONE.stop;
}

export function noteTone(n: PaceNote): string {
  switch (n.kind) {
    case 'corner': return gradeTone(n.grade ?? 3);
    case 'jump': return TONE.easy;
    case 'caution': return TONE.stop;
    case 'water': return TONE.water;
    default: return TONE.info;
  }
}

/** bend of the arrow for each grade: degrees turned, radius, tail length. Index = grade, 0 = hairpin. */
const BEND: [number, number, number][] = [
  [180, 17, 24], // hairpin
  [136, 19, 15],
  [106, 24, 16],
  [82, 30, 16],
  [60, 38, 16],
  [40, 52, 16],
  [22, 74, 16],
];

const INK_EDGE = 'rgba(8,10,11,.86)';
const R = Math.PI / 180;
function f(n: number): string { return (Math.round(n * 10) / 10).toString(); }

interface Arrow { d: string; head: string; inside: [number, number]; }

/**
 * The corner arrow for a RIGHT turn inside a 100 x 100 box: up from the bottom, round the bend, arrowhead.
 * The bend is the real message: almost straight for a six, a walking stick for a one, a U for a hairpin.
 */
export function cornerArrow(grade: number, mods: readonly NoteMod[]): Arrow {
  const g = grade < 0 ? 0 : grade > 6 ? 6 : Math.round(grade);
  let [deg, r, tail] = BEND[g];
  if (mods.includes('long')) { r *= 1.18; deg = Math.min(180, deg + 10); }
  if (mods.includes('short')) { r *= 0.85; }
  const tight = mods.includes('tightens'), opens = mods.includes('opens');
  const th = deg * R;
  const HEAD = 15, TOP = 80;
  // how far the shape reaches above the end of the stem
  const reach = deg <= 90 ? r * Math.sin(th) + (tail + HEAD) * Math.cos(th) : r;
  const stem = Math.max(12, TOP - reach);
  let x = 0, y = 0;
  let d = `M0 0L0 ${f(-stem)}`;
  y = -stem;
  // main arc: centre is to the right of the stem
  const cx = x + r, cy = y;
  let ex = cx - r * Math.cos(th), ey = cy - r * Math.sin(th);
  d += `A${f(r)} ${f(r)} 0 0 1 ${f(ex)} ${f(ey)}`;
  let dir = th;
  if (tight) {
    // a tighter hook at the end: the corner closes up
    const r2 = r * 0.42, extra = 42 * R;
    const c2x = ex + r2 * Math.cos(dir), c2y = ey + r2 * Math.sin(dir);
    dir += extra;
    ex = c2x - r2 * Math.cos(dir); ey = c2y - r2 * Math.sin(dir);
    d += `A${f(r2)} ${f(r2)} 0 0 1 ${f(ex)} ${f(ey)}`;
  }
  const dx = Math.sin(dir), dy = -Math.cos(dir);
  const t = opens ? tail + 12 : tail;
  const bx = ex + dx * t, by = ey + dy * t;
  d += `L${f(bx)} ${f(by)}`;
  const tipX = bx + dx * HEAD, tipY = by + dy * HEAD, hw = 13;
  const head = `M${f(tipX)} ${f(tipY)}L${f(bx - dy * hw)} ${f(by + dx * hw)}L${f(bx + dy * hw)} ${f(by - dx * hw)}Z`;
  // the inside of the bend, for the "don't cut" post and the "cut" line
  const mid = th * 0.5;
  const inside: [number, number] = [cx - (r - 17) * Math.cos(mid) * (r > 17 ? 1 : 0), cy - Math.max(0, r - 17) * Math.sin(mid)];
  return { d, head, inside };
}

/** bounding box of an arrow, found by walking its numbers (good enough: arcs are inside their end points plus radius) */
function arrowBox(grade: number, mods: readonly NoteMod[]): { x0: number; x1: number; y0: number; y1: number } {
  const g = grade < 0 ? 0 : grade > 6 ? 6 : Math.round(grade);
  let [deg, r, tail] = BEND[g];
  if (mods.includes('long')) { r *= 1.18; deg = Math.min(180, deg + 10); }
  if (mods.includes('short')) r *= 0.85;
  const th = deg * R, HEAD = 15;
  const reach = deg <= 90 ? r * Math.sin(th) + (tail + HEAD) * Math.cos(th) : r;
  const stem = Math.max(12, 80 - reach);
  let x1 = 0, y0 = -stem, y1 = 0;
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const a = th * i / steps;
    x1 = Math.max(x1, r - r * Math.cos(a)); y0 = Math.min(y0, -stem - r * Math.sin(a));
  }
  let dir = th, ex = r - r * Math.cos(th), ey = -stem - r * Math.sin(th);
  if (mods.includes('tightens')) {
    const r2 = r * 0.42, c2x = ex + r2 * Math.cos(dir), c2y = ey + r2 * Math.sin(dir);
    for (let i = 1; i <= 8; i++) {
      const a = dir + 42 * R * i / 8;
      x1 = Math.max(x1, c2x - r2 * Math.cos(a)); y0 = Math.min(y0, c2y - r2 * Math.sin(a)); y1 = Math.max(y1, c2y - r2 * Math.sin(a));
    }
    dir += 42 * R; ex = c2x - r2 * Math.cos(dir); ey = c2y - r2 * Math.sin(dir);
  }
  const t = (mods.includes('opens') ? tail + 12 : tail) + HEAD;
  const tx = ex + Math.sin(dir) * t, ty = ey - Math.cos(dir) * t;
  // the head is 13 wide each side of its line
  x1 = Math.max(x1, tx + 13); y0 = Math.min(y0, ty - 13); y1 = Math.max(y1, ty + 13);
  return { x0: -8, x1: x1 + 4, y0, y1 };
}

/** two layers: all the dark edges first, then all the colour, so that parts of one sign never cut into each other */
class Layers {
  edge = s('g', {});
  ink = s('g', {});
  line(d: string, tone: string, width: number, dash?: string): this {
    const base: Record<string, string | number> = { d, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    if (dash) { base['stroke-dasharray'] = dash; base['stroke-linecap'] = 'butt'; }
    this.edge.appendChild(s('path', { ...base, stroke: INK_EDGE, 'stroke-width': width + 7 }));
    this.ink.appendChild(s('path', { ...base, stroke: tone, 'stroke-width': width }));
    return this;
  }
  shape(d: string, tone: string, round = 4): this {
    this.edge.appendChild(s('path', { d, fill: INK_EDGE, stroke: INK_EDGE, 'stroke-width': round + 7, 'stroke-linejoin': 'round' }));
    this.ink.appendChild(s('path', { d, fill: tone, stroke: tone, 'stroke-width': round, 'stroke-linejoin': 'round' }));
    return this;
  }
  dot(x: number, y: number, r: number, tone: string): this {
    this.edge.appendChild(s('circle', { cx: f(x), cy: f(y), r: r + 3.5, fill: INK_EDGE }));
    this.ink.appendChild(s('circle', { cx: f(x), cy: f(y), r, fill: tone }));
    return this;
  }
  group(transform?: string): SVGGElement {
    const g = s('g', transform ? { transform } : {});
    g.appendChild(this.edge); g.appendChild(this.ink);
    return g;
  }
}

const W = 12; // weight of every pace-note line

function cornerSign(n: { dir?: 'L' | 'R'; grade?: number; mods: readonly NoteMod[] }, tone: string): SVGGElement {
  const grade = n.grade ?? 3;
  const a = cornerArrow(grade, n.mods), box = arrowBox(grade, n.mods);
  const L = new Layers();
  L.line(a.d, tone, W);
  L.shape(a.head, tone);
  if (n.mods.includes('dontcut')) L.dot(a.inside[0], a.inside[1], 7.5, TONE.info);
  // centre the drawing in the box; mirror it for a left turn
  const w = box.x1 - box.x0, hgt = box.y1 - box.y0;
  const k = Math.min(1, 84 / hgt, 84 / w);
  const tx = 50 - (box.x0 + w / 2) * k, ty = 50 - (box.y0 + hgt / 2) * k;
  const inner = `translate(${f(tx)} ${f(ty)}) scale(${f(k * 100) === '100' ? 1 : k})`;
  return L.group(n.dir === 'L' ? `translate(100 0) scale(-1 1) ${inner}` : inner);
}

function crestSign(tone: string, intoDip: boolean): SVGGElement {
  const L = new Layers();
  if (intoDip) L.line('M8 52C30 52 30 86 50 86S70 52 92 52', tone, W).line('M50 8L50 34', tone, 9).shape('M50 56L36 36L64 36Z', tone);
  else L.line('M8 78C32 78 30 44 50 44S68 78 92 78', tone, W).shape('M50 8L64 28L36 28Z', tone);
  return L.group();
}

function jumpSign(tone: string): SVGGElement {
  // a little car in the air over a hump: the one sign every child gets at once
  const L = new Layers();
  L.line('M6 88C30 88 34 68 50 68S70 88 94 88', TONE.info, W);
  const car = new Layers();
  car.shape('M-27 -3H27V9H-27Z', tone, 6);
  car.shape('M-13 -5L-7 -17H9L17 -5Z', tone, 5);
  car.dot(-15, 11, 7, tone).dot(15, 11, 7, tone);
  const g = L.group();
  g.appendChild(car.group('translate(50 34) rotate(-13)'));
  return g;
}

function straightSign(tone: string): SVGGElement {
  const L = new Layers();
  L.line('M50 90L50 34', tone, W).shape('M50 10L66 34L34 34Z', tone);
  return L.group();
}

function bridgeSign(tone: string): SVGGElement {
  const L = new Layers();
  // a stone bridge from the side, as a child draws one: a solid deck on two legs with a round arch between
  L.shape('M6 28H94V46H86V84H70V68A20 20 0 0 0 30 68V84H14V46H6Z', tone, 5);
  return L.group();
}

function waterSign(tone: string): SVGGElement {
  const L = new Layers();
  const wave = (y: number) => `M8 ${y}C20 ${y - 14} 30 ${y - 14} 42 ${y}S64 ${y + 14} 76 ${y}S88 ${y - 10} 92 ${y - 6}`;
  L.line(wave(34), tone, 9).line(wave(60), tone, 9).line(wave(86), tone, 9);
  return L.group();
}

function cautionSign(tone: string): SVGGElement {
  const L = new Layers();
  L.shape('M50 10L92 84L8 84Z', tone, 8);
  const g = L.group();
  g.appendChild(s('path', { d: 'M50 34L50 58', stroke: '#14110f', 'stroke-width': 10, 'stroke-linecap': 'round', fill: 'none' }));
  g.appendChild(s('circle', { cx: 50, cy: 72, r: 5.6, fill: '#14110f' }));
  return g;
}

/** a road that divides: one way goes on smoothly, the other one in humps, on the side where it lies */
function forkSign(tone: string, rough: 'L' | 'R'): SVGGElement {
  const L = new Layers(), x = (v: number) => rough === 'L' ? v : 100 - v;
  L.line(`M50 92V66C50 52 ${x(74)} 50 ${x(76)} 34V26`, tone, 11).shape(`M${x(76)} 6L${x(92)} 28L${x(60)} 28Z`, tone);
  L.line(`M50 66C48 58 ${x(36)} 60 ${x(35)} 52S${x(20)} 47 ${x(25)} 39S${x(18)} 33 ${x(22)} 26`, TONE.slow, 9).shape(`M${x(21)} 6L${x(36)} 28L${x(6)} 28Z`, TONE.slow);
  return L.group();
}

function finishSign(): SVGGElement {
  const g = s('g', {});
  g.appendChild(s('path', { d: 'M20 8L20 94', stroke: INK_EDGE, 'stroke-width': 13, 'stroke-linecap': 'round', fill: 'none' }));
  g.appendChild(s('rect', { x: 22, y: 9, width: 70, height: 50, fill: INK_EDGE, stroke: INK_EDGE, 'stroke-width': 7, 'stroke-linejoin': 'round' }));
  g.appendChild(s('rect', { x: 24, y: 12, width: 66, height: 44, fill: TONE.info }));
  let d = '';
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) if ((i + j) % 2 === 0) d += `M${24 + i * 11} ${12 + j * 11}h11v11h-11z`;
  g.appendChild(s('path', { d, fill: '#14110f' }));
  g.appendChild(s('path', { d: 'M20 8L20 94', stroke: TONE.info, 'stroke-width': 6, 'stroke-linecap': 'round', fill: 'none' }));
  return g;
}

/** The drawn sign for one pace note, in a 100 x 100 box. */
export function noteSign(n: PaceNote, cls = 'foc-sign'): SVGSVGElement {
  const tone = noteTone(n);
  let g: SVGGElement;
  switch (n.kind) {
    case 'corner': g = cornerSign(n, tone); break;
    case 'crest': g = crestSign(tone, false); break;
    case 'dip': g = crestSign(tone, true); break;
    case 'jump': g = jumpSign(tone); break;
    case 'bridge': g = bridgeSign(tone); break;
    case 'water': g = waterSign(tone); break;
    case 'caution': g = cautionSign(tone); break;
    case 'fork': g = forkSign(tone, n.dir ?? 'L'); break;
    case 'finish': g = finishSign(); break;
    default: g = straightSign(tone);
  }
  return svg('0 0 100 100', cls, g);
}

/** words for a note: the big line ("Left 4", "Hairpin right", "Jump") and the small extras ("Tightens") */
export function noteWords(n: PaceNote): { main: string; extra: string } {
  const side = n.dir === 'L' ? 'Left' : 'Right';
  let main: string;
  switch (n.kind) {
    case 'corner': main = n.grade === 0 ? 'Hairpin' : side + ' ' + (n.grade ?? ''); break;
    case 'crest': main = 'Crest'; break;
    case 'jump': main = 'Jump'; break;
    case 'dip': main = 'Dip'; break;
    case 'bridge': main = 'Bridge'; break;
    case 'water': main = 'Water'; break;
    case 'caution': main = 'Caution'; break;
    case 'fork': return { main: 'Fork', extra: `Rough ${side.toLowerCase()}` };
    case 'finish': main = 'Finish'; break;
    default: main = n.gap > 0 ? String(n.gap) : 'Straight';
  }
  const words: string[] = [];
  for (const m of n.mods) {
    const w = MOD_WORD[m];
    if (w) words.push(w);
  }
  return { main, extra: words.join(' · ') };
}

export const MOD_WORD: Record<NoteMod, string> = {
  long: 'Long', short: 'Short', tightens: 'Tightens', opens: 'Opens', dontcut: 'Don\u2019t cut', cut: 'Cut',
  overcrest: 'Over crest', intodip: 'Into dip', late: 'Late', narrows: 'Narrows', maybe: 'Maybe',
};

// ------------------------------------------------------------------------------------------------ logotype

/**
 * "FLAT OVER CREST", drawn letter by letter: a heavy, squared, forward-leaning grotesque in the manner of the lettering
 * on 1990s rally cars and timing screens. FLAT and CREST carry the weight; OVER rides small over a crest line, which is
 * the pace-note sign for a crest and the one piece of colour.
 */
const T = 21; // stroke of the big letters, cap height 100

type Piece = { rect?: [number, number, number, number]; line?: string; clip?: boolean };
interface Letter { w: number; pieces: Piece[] }

function letter(ch: string): Letter {
  const t = T, m = t / 2;
  switch (ch) {
    case 'F': return { w: 62, pieces: [{ rect: [0, 0, t, 100] }, { rect: [0, 0, 62, t] }, { rect: [0, 41, 52, t - 1] }] };
    case 'L': return { w: 58, pieces: [{ rect: [0, 0, t, 100] }, { rect: [0, 100 - t, 58, t] }] };
    case 'T': return { w: 66, pieces: [{ rect: [0, 0, 66, t] }, { rect: [33 - m, 0, t, 100] }] };
    case 'E': return { w: 62, pieces: [{ rect: [0, 0, t, 100] }, { rect: [0, 0, 62, t] }, { rect: [0, 40, 54, t - 1] }, { rect: [0, 100 - t, 62, t] }] };
    case 'A': return { w: 78, pieces: [{ line: 'M7 112L39 -12L71 112', clip: true }, { rect: [20, 60, 38, t - 3] }] };
    case 'V': return { w: 78, pieces: [{ line: 'M7 -12L39 112L71 -12', clip: true }] };
    case 'O': return { w: 74, pieces: [{ line: `M${m} 26A16 16 0 0 1 ${m + 16} ${m}L${74 - m - 16} ${m}A16 16 0 0 1 ${74 - m} 26L${74 - m} 74A16 16 0 0 1 ${74 - m - 16} ${100 - m}L${m + 16} ${100 - m}A16 16 0 0 1 ${m} 74Z` }] };
    case 'C': return { w: 70, pieces: [{ line: `M${70 - m} 34L${70 - m} 26A16 16 0 0 0 ${70 - m - 16} ${m}L${m + 16} ${m}A16 16 0 0 0 ${m} 26L${m} 74A16 16 0 0 0 ${m + 16} ${100 - m}L${70 - m - 16} ${100 - m}A16 16 0 0 0 ${70 - m} 74L${70 - m} 66` }] };
    case 'R': return { w: 72, pieces: [
      { rect: [0, 0, t, 100] },
      { line: `M${m} ${m}L${72 - m - 15} ${m}A15 15 0 0 1 ${72 - m} ${m + 15}L${72 - m} ${49 - 15}A15 15 0 0 1 ${72 - m - 15} 49L${m} 49` },
      { line: 'M36 49L66 112', clip: true },
    ] };
    case 'S': return { w: 70, pieces: [{ line: `M${70 - m} 33L${70 - m} 26A15.5 15.5 0 0 0 ${70 - m - 15.5} ${m}L${m + 15.5} ${m}A15.5 15.5 0 0 0 ${m} 26L${m} 34.5A15.5 15.5 0 0 0 ${m + 15.5} 50L${70 - m - 15.5} 50A15.5 15.5 0 0 1 ${70 - m} 65.5L${70 - m} 74A15.5 15.5 0 0 1 ${70 - m - 15.5} ${100 - m}L${m + 15.5} ${100 - m}A15.5 15.5 0 0 1 ${m} 74L${m} 67` }] };
    default: return { w: 30, pieces: [] };
  }
}

let clipSerial = 0;

function word(text: string, gap: number, fill: string): { g: SVGGElement; width: number } {
  const g = s('g', { fill, stroke: fill });
  let x = 0;
  for (const ch of text) {
    const L = letter(ch);
    const lg = s('g', { transform: `translate(${x} 0)` });
    for (const p of L.pieces) {
      if (p.rect) lg.appendChild(s('rect', { x: p.rect[0], y: p.rect[1], width: p.rect[2], height: p.rect[3], stroke: 'none' }));
      else if (p.line) {
        const path = s('path', { d: p.line, fill: 'none', 'stroke-width': T, 'stroke-linejoin': 'miter', 'stroke-miterlimit': 8, 'stroke-linecap': 'butt' });
        if (p.clip) {
          const id = 'foc-clip-' + (clipSerial++);
          lg.appendChild(s('clipPath', { id }, s('rect', { x: -20, y: 0, width: L.w + 40, height: 100 })));
          lg.appendChild(s('g', { 'clip-path': `url(#${id})` }, path));
        } else lg.appendChild(path);
      }
    }
    g.appendChild(lg);
    x += L.w + gap;
  }
  return { g, width: x - gap };
}

export const SIGNAL = '#ffb800';
export const INK = '#f3f0e8';

/** The full one-line logotype. viewBox height 140; width about 1090. */
export function logotype(cls = 'foc-logo'): SVGSVGElement {
  const gap = 15;
  const flat = word('FLAT', gap, INK);
  const crest = word('CREST', gap, INK);
  const over = word('OVER', gap, INK);
  const k = 0.36;                       // OVER is small
  const overW = over.width * k;
  const slot = overW + 76;              // room between the two big words
  const x1 = flat.width + slot;
  const total = x1 + crest.width;
  const skew = -11;
  const root = s('g', { transform: `translate(34 22) skewX(${skew})` });
  // classes for the title animation sit on the letters; the placing sits on a wrapper, because a CSS transform replaces the attribute
  flat.g.setAttribute('class', 'big');
  crest.g.setAttribute('class', 'big b');
  over.g.setAttribute('class', 'small');
  const ox = flat.width + (slot - overW) / 2;
  const crestAt = s('g', { transform: `translate(${x1} 0)` }, crest.g);
  const overAt = s('g', { transform: `translate(${f(ox)} 2) scale(${k})` }, over.g);
  // the crest: flat, up and over, flat again
  const a = flat.width + 14, b = x1 - 14, mid = (a + b) / 2, y = 100 - 4.5, top = 56;
  const hump = s('path', {
    d: `M${f(a)} ${y}C${f(a + (mid - a) * 0.55)} ${y} ${f(mid - (mid - a) * 0.5)} ${top} ${f(mid)} ${top}S${f(b - (b - mid) * 0.55)} ${y} ${f(b)} ${y}`,
    fill: 'none', stroke: SIGNAL, 'stroke-width': 9, 'stroke-linecap': 'butt', class: 'hump', pathLength: 1,
  });
  root.appendChild(flat.g); root.appendChild(crestAt); root.appendChild(overAt); root.appendChild(hump);
  const el = svg(`0 0 ${Math.ceil(total + 48)} 144`, cls, root);
  el.setAttribute('role', 'img');
  el.removeAttribute('aria-hidden');
  el.setAttribute('aria-label', 'Flat Over Crest');
  return el;
}

/** The small emblem: an arrow going flat over a crest. Used where the full name would be too much. */
export function emblem(cls = 'foc-emblem'): SVGSVGElement {
  return svg('0 0 100 100', cls,
    s('path', { d: 'M6 80C34 80 30 50 50 50S66 80 94 80', fill: 'none', stroke: SIGNAL, 'stroke-width': 9 }),
    s('path', { d: 'M50 38L50 16M36 28L50 12L64 28', fill: 'none', stroke: INK, 'stroke-width': 9, 'stroke-linejoin': 'miter' }),
  );
}

// ------------------------------------------------------------------------------------------------ small icons

const line = (d: string, w = 6): SVGPathElement => s('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
const solid = (d: string): SVGPathElement => s('path', { d, fill: 'currentColor' });

export function weatherIcon(kind: WeatherIcon, cls = 'foc-ico'): SVGSVGElement {
  const cloud = 'M28 62A15 15 0 0 1 30 32A21 21 0 0 1 70 30A16 16 0 0 1 74 62Z';
  switch (kind) {
    case 'mist': return svg('0 0 100 100', cls, line('M14 30H70M30 46H88M12 62H60M36 78H86', 7));
    case 'rain': return svg('0 0 100 100', cls, line(cloud), line('M34 74L28 88M52 74L46 88M70 74L64 88', 6));
    case 'snow': return svg('0 0 100 100', cls, line(cloud), line('M32 80L32 80.1M50 86L50 86.1M68 80L68 80.1', 9));
    case 'night': return svg('0 0 100 100', cls, line('M66 20A32 32 0 1 0 82 66A26 26 0 0 1 66 20Z'), line('M24 86L24 86.1M46 90L46 90.1', 7));
    case 'cloudsun': return svg('0 0 100 100', cls, line('M30 78A13 13 0 0 1 32 52A18 18 0 0 1 66 50A14 14 0 0 1 70 78Z'), line('M58 34A14 14 0 0 1 84 44M70 10V18M92 22L86 28M94 44H88', 6));
    case 'lowsun': return svg('0 0 100 100', cls, line('M10 70H90M28 70A22 22 0 0 1 72 70M50 22V32M18 40L25 47M82 40L75 47M26 84H74', 6));
    default: return svg('0 0 100 100', cls, line('M50 32A18 18 0 1 0 50 68A18 18 0 1 0 50 32ZM50 8V18M50 82V92M8 50H18M82 50H92M20 20L27 27M73 73L80 80M80 20L73 27M27 73L20 80', 6));
  }
}

/** a sign for what the road is made of: stones, drops, a flake or the smooth dark of tarmac */
export function surfaceIcon(kind: 'gravel' | 'tarmac' | 'snow' | 'dirt', cls = 'foc-ico'): SVGSVGElement {
  switch (kind) {
    case 'tarmac': return svg('0 0 100 100', cls, line('M34 12L18 88M66 12L82 88', 6), line('M50 16V30M50 44V58M50 72V86', 6));
    case 'snow': return svg('0 0 100 100', cls, line('M50 10V90M15 30L85 70M15 70L85 30M50 26L40 16M50 26L60 16M50 74L40 84M50 74L60 84', 6));
    case 'dirt': return svg('0 0 100 100', cls, line('M34 12L18 88M66 12L82 88', 6), line('M44 34L44 34.1M56 52L56 52.1M46 72L46 72.1', 9));
    default: return svg('0 0 100 100', cls, line('M34 12L18 88M66 12L82 88', 6), line('M48 24L48 24.1M56 40L56 40.1M44 54L44 54.1M54 68L54 68.1M46 82L46 82.1', 8));
  }
}

export type IconName = 'play' | 'pause' | 'camera' | 'reset' | 'ghost' | 'left' | 'right' | 'up' | 'down' | 'check' | 'dice' | 'clock' | 'flag' | 'hand' | 'eye' | 'star' | 'dot' | 'horn' | 'lock' | 'cross' | 'circle' | 'square' | 'triangle' | 'leave';

export function icon(name: IconName, cls = 'foc-ico'): SVGSVGElement {
  switch (name) {
    case 'cross': return svg('0 0 100 100', cls, line('M16 16L84 84M84 16L16 84', 12));
    case 'circle': return svg('0 0 100 100', cls, line('M50 12A38 38 0 1 0 50 88A38 38 0 1 0 50 12Z', 12));
    case 'square': return svg('0 0 100 100', cls, line('M17 17H83V83H17Z', 12));
    case 'triangle': return svg('0 0 100 100', cls, line('M50 13L90 82H10Z', 12));
    case 'leave': return svg('0 0 100 100', cls, line('M44 20L16 44L44 68M18 44H64A20 20 0 0 1 64 84H48', 10));
    case 'lock': return svg('0 0 100 100', cls, line('M32 46V32A18 18 0 0 1 68 32V46', 10), solid('M20 44H80V90H20Z'));
    case 'horn': return svg('0 0 100 100', cls, line('M14 40V60H34L58 78V22L34 40Z'), line('M70 36A20 20 0 0 1 70 64M80 22A38 38 0 0 1 80 78', 7));
    case 'play': return svg('0 0 100 100', cls, solid('M30 16L84 50L30 84Z'));
    case 'pause': return svg('0 0 100 100', cls, solid('M24 16H42V84H24ZM58 16H76V84H58Z'));
    case 'camera': return svg('0 0 100 100', cls, line('M12 32H30L38 20H62L70 32H88V80H12Z'), line('M50 42A14 14 0 1 0 50 70A14 14 0 1 0 50 42Z'));
    case 'reset': return svg('0 0 100 100', cls, line('M78 50A28 28 0 1 1 64 26', 7), line('M56 10L68 26L50 34', 7));
    case 'ghost': return svg('0 0 100 100', cls, line('M22 86V44A28 28 0 0 1 78 44V86L64 74L50 86L36 74Z'), line('M40 46L40 46.1M60 46L60 46.1', 9));
    case 'left': return svg('0 0 100 100', cls, line('M62 18L30 50L62 82', 10));
    case 'right': return svg('0 0 100 100', cls, line('M38 18L70 50L38 82', 10));
    case 'up': return svg('0 0 100 100', cls, line('M18 62L50 30L82 62', 10));
    case 'down': return svg('0 0 100 100', cls, line('M18 38L50 70L82 38', 10));
    case 'check': return svg('0 0 100 100', cls, line('M16 54L40 78L86 24', 10));
    case 'dice': return svg('0 0 100 100', cls, line('M16 16H84V84H16Z'), line('M34 34L34 34.1M66 66L66 66.1M50 50L50 50.1M66 34L66 34.1M34 66L34 66.1', 10));
    case 'clock': return svg('0 0 100 100', cls, line('M50 14A36 36 0 1 0 50 86A36 36 0 1 0 50 14Z'), line('M50 30V50L64 60', 7));
    case 'flag': return svg('0 0 100 100', cls, line('M22 10V92', 7), solid('M26 14H50V30H26ZM50 30H74V46H50ZM26 46H50V62H26ZM74 14H86V30H74Z'), line('M26 14H86V62H26', 4));
    case 'hand': return svg('0 0 100 100', cls, line('M30 90V20M30 20H52A14 14 0 0 1 52 48H30', 9));
    case 'star': return svg('0 0 100 100', cls, solid('M50 6L61.8 35.6L93.5 37.8L69.1 58.2L76.9 89L50 72.1L23.1 89L30.9 58.2L6.5 37.8L38.2 35.6Z'));
    case 'dot': return svg('0 0 100 100', cls, solid('M50 22A28 28 0 1 0 50 78A28 28 0 1 0 50 22Z'));
    case 'eye': return svg('0 0 100 100', cls, line('M8 50C24 24 76 24 92 50C76 76 24 76 8 50Z'), line('M50 38A12 12 0 1 0 50 62A12 12 0 1 0 50 38Z'));
  }
}

/** a thumb up in a green disc: this one suits. Down in a red one: this one does not */
export function thumb(up: boolean, cls = 'foc-thumb'): SVGSVGElement {
  return svg('0 0 100 100', cls, s('circle', { cx: 50, cy: 50, r: 48, fill: up ? '#35b65a' : '#d8392c' }),
    s('g', { transform: up ? 'translate(50 49) scale(.72) translate(-50 -51)' : 'translate(50 51) rotate(180) scale(-.72 .72) translate(-50 -51)' },
      s('path', { d: 'M9 46H26V92H9Z', fill: '#fff' }),
      s('path', { d: 'M33 48C42 42 47 30 48 17C49 7 65 8 65 23C65 30 63 36 61 41H84C95 41 95 54 87 56C94 59 93 70 84 71C89 75 87 84 79 85C82 90 79 95 72 95H50C42 95 38 92 33 89Z', fill: '#fff' })));
}

/** what a medal is for: a road that runs to the horizon, or a car from the side */
const FOR = { road: 'M45.5 45H54.5L66 79H34Z', car: 'M30 71V63L37 60L43 50H58L65 60L71 63V71H67A6.5 6.5 0 0 0 54 71H47A6.5 6.5 0 0 0 34 71Z',
  bike: 'M31 60L46 61.5L51 56L57.5 57L55 51.6L51 50.6L52 47.4L58.4 49.4L66 70L62.6 71.4L59.4 63L54.4 70.8H44.6L37.6 72.8L36.4 69.4L42 66ZM29 71A7.6 7.6 0 1 1 44.2 71A7.6 7.6 0 1 1 29 71ZM56.6 71A7.6 7.6 0 1 1 71.8 71A7.6 7.6 0 1 1 56.6 71Z' } as const;
const stamp = (what: keyof typeof FOR, tone: string, gap: string): SVGElement[] => [s('path', { d: FOR[what], fill: tone }), what === 'road' ? s('path', { d: 'M49 48.5H51V54H49ZM48.6 58H51.4V64.5H48.6ZM48 69H52V76.5H48Z', fill: gap }) : what === 'bike' ? s('path', { d: 'M32.6 71A4 4 0 1 0 40.6 71A4 4 0 1 0 32.6 71ZM60.2 71A4 4 0 1 0 68.2 71A4 4 0 1 0 60.2 71Z', fill: gap }) : s('path', { d: 'M36 71A4.6 4.6 0 1 0 45.2 71A4.6 4.6 0 1 0 36 71ZM56 71A4.6 4.6 0 1 0 65.2 71A4.6 4.6 0 1 0 56 71Z', fill: tone })];
/** five blades round a hub, for the dial of the fans; it turns by itself in the style sheet */
export const fanBlades = (): SVGSVGElement => svg('0 0 100 100', 'blades', s('circle', { cx: 50, cy: 50, r: 45, fill: 'none', stroke: 'currentColor', 'stroke-width': 5, 'stroke-opacity': 0.45 }),
  s('g', { class: 'spin' }, ...[0, 72, 144, 216, 288].map(a => s('path', { d: 'M50 50C46 36 50 20 64 14C72 24 66 40 50 50Z', fill: 'currentColor', transform: `rotate(${a} 50 50)` })), s('circle', { cx: 50, cy: 50, r: 8, fill: 'currentColor' })));

/** the three that nobody speaks of, seen from the side. In the dark until they are won: then only a question mark says that something is there */
const DARK: Partial<Record<CarId, string>> = {
  midge: 'M12 50C13 38 24 33 38 31C44 18 58 13 74 14C90 15 99 22 103 32C110 34 113 41 112 50Z', gale: 'M4 50C5 42 16 37 34 34C46 22 60 17 74 18C88 19 100 25 112 28L122 20L125 22L120 34C122 40 122 46 121 50Z',
  peregrine: 'M2 50C6 44 22 41 40 38C50 26 60 20 72 21C84 22 92 30 104 32L110 12L126 10L120 34C122 40 121 46 119 50Z',
};
export const darkCar = (id: CarId, won = false): SVGSVGElement => svg('0 0 128 64', 'foc-dark' + (won ? ' won' : ''), s('path', { d: DARK[id] ?? DARK.gale!, fill: 'currentColor' }), ...[32, 96].map(cx => s('circle', { cx, cy: 50, r: 11, fill: 'currentColor', stroke: '#0c0f11', 'stroke-width': 3 })),
  won ? null : s('text', { x: 68, y: 47, 'text-anchor': 'middle', 'font-size': 30, 'font-weight': 700, 'font-family': 'FOC Cond, sans-serif', fill: '#8b949b' }, document.createTextNode('?')));

/** the medals as they are shown: platinum is a gold one for everything but the eye */
export type Shown = 'platinum' | 'gold' | 'silver' | 'bronze';
export const shownMedal = (r: { medal: Exclude<Shown, 'platinum'> | null; platinum?: number } | null): Shown | null => (r?.platinum ? 'platinum' : r?.medal ?? null);
/** a medal on its ribbon: platinum with a star, gold, silver, bronze, or an empty ring when none; `what`: with a road or a car on it */
export function medalDisc(medal: Shown | null, cls = 'foc-medal', what?: keyof typeof FOR): SVGSVGElement {
  const tone = medal === 'platinum' ? '#a5ecff' : medal === 'gold' ? '#ffc93c' : medal === 'silver' ? '#d9dde0' : medal === 'bronze' ? '#d98b52' : 'none';
  if (!medal) return svg('0 0 100 100', cls, s('circle', { cx: 50, cy: what ? 62 : 58, r: what ? 34 : 30, fill: 'none', stroke: 'currentColor', 'stroke-width': what ? 4 : 6, 'stroke-opacity': 0.4 }), ...what ? [s('g', { opacity: 0.4 }, s('path', { d: FOR[what], fill: 'currentColor' }))] : []);
  return svg('0 0 100 100', cls,
    s('path', { d: 'M24 0H44L58 34H38Z', fill: INK, 'fill-opacity': 0.55 }),
    s('path', { d: 'M76 0H56L42 34H62Z', fill: INK, 'fill-opacity': 0.85 }),
    s('circle', { cx: 50, cy: 62, r: 34, fill: tone }),
    s('circle', { cx: 50, cy: 62, r: what ? 30 : 24, fill: 'none', stroke: 'rgba(0,0,0,.26)', 'stroke-width': what ? 2.5 : 4 }),
    ...what ? stamp(what, '#3b2a14', tone) : medal === 'platinum' ? [s('path', { d: STAR, transform: 'translate(50 63) scale(.38)', fill: '#fff' })] : [],
  );
}

/** three tones each for bronze, silver and gold: lit, plain, in the shade */
const SHINE = [['#ffd2ab', '#d98b52', '#8f5226'], ['#ffffff', '#d3d8dc', '#878f96'], ['#fff3b8', '#ffc93c', '#b97a1b']] as const;
const STAR = 'M0 -50L14.7 -15L52 -14L22 8L33 45L0 24L-33 45L-22 8L-52 -14L-14.7 -15Z';

/** a cup in bronze (1), silver (2) or gold (3); 0: only its outline, for one still to be won */
export function trophy(grade: 0 | 1 | 2 | 3, cls = 'foc-cup'): SVGSVGElement {
  const bowl = 'M24 7H76V30C76 50 65 61 50 61S24 50 24 30Z', ears = 'M24 15H10C9 33 17 42 30 44M76 15H90C91 33 83 42 70 44', stem = 'M45 59H55L58 76H42Z', foot = 'M27 76H73V94H27Z';
  const round = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;
  if (!grade) return svg('0 0 100 100', cls, s('g', { stroke: 'currentColor', 'stroke-opacity': 0.45, 'stroke-width': 4.5, ...round }, ...[bowl, ears, stem, foot].map(d => s('path', { d }))));
  const [lit, plain, shade] = SHINE[grade - 1]!;
  return svg('0 0 100 100', cls, s('path', { d: ears, stroke: shade, 'stroke-width': 9, ...round }), s('path', { d: ears, stroke: plain, 'stroke-width': 5, ...round }), s('path', { d: stem, fill: shade }), s('path', { d: bowl, fill: plain }),
    s('path', { d: 'M62 7H76V30C76 50 65 61 50 61C60 54 64 40 62 7Z', fill: shade, 'fill-opacity': 0.55 }), s('path', { d: 'M31 12H38C37 30 39 42 45 51C35 46 31 38 31 26Z', fill: lit, 'fill-opacity': 0.9 }), s('path', { d: 'M22 5H78V11H22Z', fill: lit }),
    s('g', { transform: 'translate(52 32) scale(.19)' }, s('path', { d: STAR, fill: shade })), s('path', { d: foot, fill: '#2b2018' }), s('path', { d: 'M36 81H64V89H36Z', fill: plain }));
}

/** the trophy of the RWC: the whole world, in gold, held up by two arms */
export function globe(cls = 'foc-cup'): SVGSVGElement {
  const [lit, plain, shade] = SHINE[2], line = { fill: 'none', stroke: shade, 'stroke-width': 1.6, 'stroke-opacity': 0.75 };
  return svg('0 0 100 100', cls, ...[[shade, 9], [plain, 5]].map(([stroke, width]) => s('path', { d: 'M44 80C41 66 14 58 15 28M56 80C59 66 86 58 85 28', fill: 'none', stroke: stroke!, 'stroke-width': width!, 'stroke-linecap': 'round' })), s('circle', { cx: 50, cy: 35, r: 29, fill: plain }),
    s('ellipse', { cx: 50, cy: 35, rx: 12, ry: 29, ...line }), s('path', { d: 'M50 6V64M21 35H79M25 20H75M25 50H75', ...line }), s('path', { d: 'M31 17C38 12 45 15 43 22C39 26 43 31 37 34C30 34 25 27 31 17ZM55 27C61 20 71 22 74 30C74 39 67 39 65 47C60 51 56 43 58 37C53 35 52 31 55 27ZM38 44C44 43 46 49 43 55C38 55 35 49 38 44Z', fill: shade, 'fill-opacity': 0.8 }),
    s('path', { d: 'M61 8A29 29 0 0 1 61 62A33 33 0 0 0 61 8Z', fill: shade, 'fill-opacity': 0.5 }), s('path', { d: 'M28 26C31 17 37 12 44 10', fill: 'none', stroke: lit, 'stroke-width': 4.5, 'stroke-linecap': 'round' }), s('path', { d: 'M38 74H62L66 82H34Z', fill: plain }), s('path', { d: 'M27 82H73V97H27Z', fill: '#2b2018' }), s('path', { d: 'M37 86H63V93H37Z', fill: plain }));
}

export function coin(cls = 'foc-coin'): SVGSVGElement {
  return svg('0 0 100 100', cls, s('circle', { cx: 50, cy: 52, r: 47, fill: '#a86c12' }), s('circle', { cx: 50, cy: 48, r: 47, fill: '#ffc93c' }), s('circle', { cx: 50, cy: 48, r: 36, fill: '#f2b021', stroke: '#c98a1a', 'stroke-width': 4 }),
    s('g', { transform: 'translate(50 50) scale(.42)' }, s('path', { d: STAR, fill: '#fff0ae' })), s('path', { d: 'M17 33A37 37 0 0 1 45 7', fill: 'none', stroke: '#fff7d1', 'stroke-width': 6, 'stroke-linecap': 'round' }));
}
