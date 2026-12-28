/** The shields of the two championships: the open road over the hills for rallies, the short lap with its longer way round for rallycross. Drawn as shapes, letters too, so that they are sharp at every size. */
import { s, svg } from './dom.ts';
import { INK, SIGNAL } from './glyphs.ts';
import { SHELL as DUNE, dustShield } from '../shared/dustshield.ts';
import type { DustClass } from '../shared/dust.ts';

export type Series = 'rwc' | 'rxwc';
const DARK = '#12161a', EARTH = '#c4713a', JOKER = '#a15cff';
const SHELL = 'M130 4C158 17 190 21 218 19C222 88 206 158 130 204C54 158 38 88 42 19C70 21 102 17 130 4Z', BAND = 'M8 128H252L242 154L252 180H8L18 154Z';
const LETTER: Record<string, [width: number, shape: string]> = {
  R: [40, 'M0 0H26Q38 0 38 12V20Q38 29 30 31L40 52H27L19 33H12V52H0ZM12 10V24H22Q26 24 26 20V14Q26 10 22 10Z'], W: [58, 'M0 0H12L17 33L24 8H34L41 33L46 0H58L48 52H36L29 27L22 52H10Z'],
  C: [38, 'M38 17H26V14Q26 10 22 10H16Q12 10 12 14V38Q12 42 16 42H22Q26 42 26 38V34H38V40Q38 52 26 52H12Q0 52 0 40V12Q0 0 12 0H26Q38 0 38 12Z'], X: [42, 'M0 0H13L21 17L29 0H42L28 26L42 52H29L21 35L13 52H0L14 26Z'],
};
const fill = (d: string, colour: string) => s('path', { d, fill: colour }), line = (d: string, colour: string, width: number, more: Record<string, string> = {}) => s('path', { d, fill: 'none', stroke: colour, 'stroke-width': width, ...more });
const checks = (x: number, y: number, across: number, down: number, size: number) => { let d = ''; for (let i = 0; i < across * down; i++) if ((i % across + Math.floor(i / across)) % 2 === 0) d += `M${x + (i % across) * size} ${y + Math.floor(i / across) * size}h${size}v${size}h${-size}z`; return fill(d, INK); };

/** out of the foreground, round two bends and over the pass, into the sun */
const hills = () => [
  s('circle', { cx: 134, cy: 66, r: 29, fill: '#ffe3a0' }), fill('M30 118L74 58L92 80L112 62L130 78L152 52L186 88L206 66L236 104V130H30Z', '#3c5f6e'), fill('M152 52L164 65L155 71L148 65L141 70L139 65ZM74 58L83 69L76 74L69 71L63 73Z', INK),
  fill('M30 130V104C62 84 96 96 122 88S196 84 236 108V130Z', '#24424a'), fill('M30 134V116C74 100 110 114 140 108S200 104 236 122V134Z', '#182c31'),
  fill('M92 134C96 118 146 118 146 106C146 97 118 99 119 91C119.500 86 126 85 128 80L131 80C131 86 126 88 126.500 91C127 95 164 93 164 106C164 121 134 120 136 134Z', DARK), line('M114 134C116 119 155 120 155 106C155 95 122.500 98 122.800 91C123 87 128.500 86 129.500 80', SIGNAL, 3.2),
];
/** tar, earth and the line, and outside of it the joker */
const lap = () => {
  const round = 'M96 108C66 108 56 86 68 70C80 54 100 60 114 68C126 75 134 66 146 56C164 42 192 54 192 80C192 98 178 108 160 108Z', longer = 'M138 108C152 124 210 120 208 78C207 44 172 36 150 53';
  return [line(longer, DARK, 15), line(round, DARK, 23), line(longer, JOKER, 8.5), line(round, INK, 16), line('M96 108C66 108 56 86 68 70C80 54 100 60 114 68C120 71.500 125 71 130 68.500', EARTH, 16), line(round, DARK, 1.8, { 'stroke-dasharray': '7 6' }), fill('M100 99h16v18h-16z', DARK), checks(100, 99, 4, 4, 4.4),
    ...[[56, 58, 3.5], [50, 70, 2.2], [66, 48, 2], [54, 96, 2.6], [80, 44, 1.5]].map(([cx, cy, r]) => s('circle', { cx: cx!, cy: cy!, r: r!, fill: EARTH }))];
};

let serial = 0;
/** the shield of Dust Run, with the outline of one's own class */
export function dustBadge(c: DustClass = 'car', cls = 'foc-shield dust'): SVGSVGElement {
  const id = `foc-shield-${serial++}`, layers = dustShield(c), draw = ({ d, fill, line, w, at }: (typeof layers)[number]) => s('path', { d, fill: fill ?? 'none', 'fill-rule': 'evenodd', ...(line && { stroke: line, 'stroke-width': w!, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }), ...(at && { transform: `translate(${at[0]} ${at[1]}) rotate(${at[2]}) scale(${at[3]})` }) }), first = layers.findIndex(l => l.inside), last = layers.findLastIndex(l => l.inside);
  return svg('0 0 260 210', cls, s('defs', {}, s('clipPath', { id }, s('path', { d: DUNE }))), ...layers.slice(0, first).map(draw), s('g', { transform: 'translate(130 104) scale(.95) translate(-130 -104)' }, s('g', { 'clip-path': `url(#${id})` }, ...layers.slice(first, last + 1).map(draw))), ...layers.slice(last + 1).map(draw));
}
export function shield(series: Series, cls = 'foc-shield'): SVGSVGElement {
  const cross = series === 'rxwc', id = `foc-shield-${serial++}`, text = cross ? 'RXWC' : 'RWC', gap = cross ? 9 : 14, k = 0.57, wide = [...text].reduce((w, c) => w + LETTER[c]![0] + gap, -gap) * k;
  let at = 0; const letters = [...text].map(c => { const [w, d] = LETTER[c]!, el = s('path', { d, 'fill-rule': 'evenodd', fill: c === 'X' ? JOKER : INK, transform: `translate(${at} 0)` }); at += w + gap; return el; });
  return svg('0 0 260 210', cls,
    s('defs', {}, s('clipPath', { id }, s('path', { d: SHELL })), s('linearGradient', { id: id + '-sky', x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: 0, 'stop-color': cross ? '#5b35a0' : '#d8691f' }), s('stop', { offset: 0.55, 'stop-color': cross ? '#27174a' : '#f7c45c' }))),
    fill(SHELL, INK),
    s('g', { transform: 'translate(130 104) scale(.95) translate(-130 -104)' }, s('g', { 'clip-path': `url(#${id})` }, s('rect', { x: 30, width: 200, height: 210, fill: `url(#${id}-sky)` }), ...(cross ? lap() : hills()), fill('M30 128H230V210H30Z', cross ? '#1a1033' : '#182c31'), checks(112.5, 183, 7, 3, 5))),
    s('path', { d: BAND, fill: DARK, stroke: INK, 'stroke-width': 4.5, 'stroke-linejoin': 'round' }), line('M24 135H236M24 173H236', cross ? JOKER : SIGNAL, 2.5),
    s('g', { transform: `translate(${130 - wide / 2} 139.5) scale(${k})` }, ...letters));
}
