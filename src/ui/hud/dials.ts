/** Printed faces are made once. Only the hands, the lit part of a bar and the figures move. */
import { s, svg } from '../dom.ts';
import { fraction, mark, type Scale } from './scales.ts';

const rad = Math.PI / 180;
const at = (r: number, a: number) => [r * Math.sin(a * rad), -r * Math.cos(a * rad)];
export const group = (x: number, y: number) => s('g', { transform: `translate(${x} ${y})` });
export const circle = (cx: number, cy: number, r: number, fill: string) => s('circle', { cx, cy, r, fill });
export const box = (x: number, y: number, width: number, height: number, fill: string, rx = 0) => s('rect', { x, y, width, height, fill, rx });
export const path = (d: string, fill: string) => s('path', { d, fill });
export function label(x: number, y: number, size: number, words: string, fill: string, weight = 600, spacing = 0) {
  return s('text', { x, y: y + size * .345, fill, 'font-size': size, 'font-weight': weight, 'letter-spacing': spacing, 'text-anchor': 'middle' }, document.createTextNode(words));
}
export const screw = (x: number, y: number) => s('g', { transform: `translate(${x} ${y}) rotate(${x % 135})` },
  circle(0, 0, 5, '#070706'), circle(0, 0, 4, '#9b9589'), box(-3.5, -1, 7, 1.6, '#373635'));
function arc(r: number, a: number, b: number, width: number, ink: string) {
  return s('path', { d: `M${at(r, a)} A${r} ${r} 0 ${+(b - a > 180)} 1 ${at(r, b)}`, fill: 'none', stroke: ink, 'stroke-width': width });
}

let serial = 0;
export class Glass {
  readonly el = svg('0 0 464 236', 'foc-face');
  private defs = s('defs');
  constructor() { this.el.append(this.defs); }
  paint(colours: string[], radial = false): string {
    const id = 'dial' + serial++, g = radial ? s('radialGradient', { id }) : s('linearGradient', { id, x1: '20%', y1: '0%', x2: '35%', y2: '100%' });
    for (let i = 0; i < colours.length; i++) g.append(s('stop', { offset: i / (colours.length - 1), 'stop-color': colours[i] }));
    this.defs.append(g);
    return `url(#${id})`;
  }
  window(x: number, y: number, w: number, h: number) {
    const id = 'cut' + serial++;
    this.defs.append(s('clipPath', { id }, box(x, y, w, h, 'white')));
    return s('g', { 'clip-path': `url(#${id})` });
  }
  readonly steel = this.paint(['#6b7379', '#f7f5ed', '#b0b3ae', '#36373a', '#171819', '#c3c7c6', '#fbfbfa', '#797f81']);
  readonly dark = this.paint(['#42484a', '#141619', '#07090b']);
}

/** One table for all the hands, in half degrees. A hand settles through the last few degrees in about 35 ms. */
const angles = Array.from({ length: 721 }, (_, i) => `rotate(${i / 2 - 180}deg)`);
export class Hand {
  private angle = -1;
  constructor(private el: SVGGElement, private sweep: number) {}
  move(position: number, seconds: number) {
    const target = 360 + (position * 2 - 1) * this.sweep * 2;
    const lag = this.angle < 0 || seconds <= 0 || seconds > .1 ? 0 : Math.exp(-seconds * 65);
    const a = Math.round(target + (this.angle - target) * lag);
    if (a !== this.angle) { this.angle = a; this.el.style.transform = angles[a]; }
  }
}

// The sign writer's figures. Centre line 10 by 16, with round bowls on the enamel clocks,
// wider shoulders on the black ones and straight cuts on the plastic binnacles.
const round = [
  'M5 0C-2 0-2 16 5 16S12 0 5 0Z', 'M1 4L6 0V16M2 16H10',
  'M0 4C0-2 10-2 10 4C10 8 1 11 0 16H10', 'M0 0H10L3 7C13 5 12 16 5 16Q1 16 0 13',
  'M8 16V0L0 11H11', 'M10 0H1L0 8C11 2 14 16 5 16Q1 16 0 13',
  'M9 1C4-2 0 3 0 10C0 18 10 18 10 11C10 5 1 5 0 10', 'M0 0H10Q4 9 3 16',
  'M5 0C-2 0 0 7 5 7.5C12 8 12 16 5 16S-2 8 5 7.5C10 7 12 0 5 0Z',
  'M1 15C6 18 10 13 10 6C10-2 0-2 0 5C0 11 9 11 10 6', 'M1 8H9',
];
const square = [
  'M0 2L2 0H8L10 2V14L8 16H2L0 14Z', 'M1 4L5 0H6V16',
  'M0 4V2L2 0H8L10 2V6L0 12V16H10', 'M0 0H8L10 2V6L8 8H3M8 8L10 10V14L8 16H0',
  'M8 16V0H7L0 9V11H11', 'M10 0H0V7H8L10 9V14L8 16H0',
  'M10 0H2L0 2V14L2 16H8L10 14V9L8 7H0', 'M0 0H10V4L3 13V16',
  'M2 8L0 6V2L2 0H8L10 2V6L8 8H2L0 10V14L2 16H8L10 14V10L8 8',
  'M0 16H8L10 14V2L8 0H2L0 2V7L2 9H10', 'M1 8H9',
];
type Print = 'enamel' | 'wide' | 'square';
function figuresOnRim(print: Print, x: number, y: number, size: number, value: string, colour: string) {
  const cut = print === 'square', wide = print === 'wide', shapes = cut ? square : round;
  const height = size / 23, width = height * (wide ? 1.19 : cut ? 1.02 : .9);
  const g = s('g', { transform: `translate(${x} ${y}) scale(${width} ${height})`, fill: 'none',
    stroke: colour, 'stroke-width': cut ? 2.7 : wide ? 2.4 : 1.9, 'stroke-linejoin': 'round', 'stroke-linecap': cut ? 'square' : 'round' });
  for (let i = 0; i < value.length; i++) {
    const n = value[i] === '-' ? 10 : Number(value[i]);
    g.append(s('path', { transform: `translate(${15 * (i - (value.length - 1) / 2) - 5} -8)`, d: shapes[n] }));
  }
  return g;
}

interface Clock {
  x: number; y: number; r: number; sweep: number;
  face: string; ink: string; red: string; hand: string;
  scale: Scale; unit: string; print?: Print; speed?: boolean; fine?: boolean; farm?: boolean; sport?: boolean;
}
/** The black pair have a short speed needle on the rim. The number is always clear inside it. */
export function clock(glass: Glass, c: Clock) {
  const { x, y, r, face, ink, red, hand, unit, scale: z, speed, fine, farm, sport } = c;
  const sweep = z.low < 0 ? Math.min(c.sweep, 111) : c.sweep;
  const dial = group(x, y), zero = fraction(z, 0), hot = z.red === Infinity ? Infinity : fraction(z, z.red), turn = (q: number) => (2 * q - 1) * sweep;
  glass.el.append(dial);
  dial.append(circle(0, 0, r, face));
  const ring = r - 8;
  if (farm && !zero) {
    dial.append(arc(ring, -sweep, -12, 13, '#477844'), arc(ring, -11, turn(hot), 13, '#df9f26'));
  }
  if (zero) dial.append(arc(ring, -sweep, turn(zero), 9, '#2bbb87'));
  if (hot < 1) dial.append(arc(ring, turn(hot), sweep, sport ? 17 : 11, red));
  dial.append(arc(ring + 6, -sweep, sweep, 1.3, ink));
  const groups = (z.high - z.low) / z.step, n = groups * 5, radius = r - (speed ? 26 : 30);
  for (let i = 0; i <= n; i++) {
    const q = i / n, a = turn(q), major = !(i % 5), length = major ? 15 : i % 2 ? 6 : 9;
    const colour = q >= hot || farm && !zero || q < zero ? '#fff4dd' : ink, w = major ? fine ? 2.4 : 3.8 : fine ? 1.3 : 1.8;
    dial.append(s('path', { d: `M${at(ring + 6, a)} L${at(ring + 6 - length, a)}`, stroke: colour, 'stroke-width': w }));
    if (!major || (groups > 10 && (i % 10 || groups % 2 && i === n - 5) && i < n && Math.abs(q - zero) > .001)) continue;
    const value = z.low + i / 5 * z.step;
    const inset = speed ? Math.min(9, Math.abs(a) / 10) : zero && Math.abs(a) < 100 ? 4 : 0;
    const [tx, ty] = at(radius - inset, a);
    const size = speed || zero ? (c.print && groups > 6 ? 13 : c.print || groups > 8 ? 14 : 16) : groups > 10 ? 19 : 23;
    if (c.print) { dial.append(figuresOnRim(c.print, tx, ty, size, mark(z, value), q >= hot ? red : ink)); continue; }
    const num = label(tx, ty, size, mark(z, value), q >= hot ? red : ink, fine ? 500 : 700);
    if (sport) num.setAttribute('transform', `skewX(-8) translate(${.14 * ty} 0)`);
    dial.append(num);
  }
  const moving = s('g', { class: 'hand' });
  if (speed) {
    moving.append(path(`M-5 -${r - 17} L0 -${r - 1} L5 -${r - 17} L0 -${r - 12}Z`, hand));
    dial.append(moving);
  } else {
    dial.append(label(0, -31, 15, unit, ink, 600, .6));
    const width = fine ? 2.6 : 4.6;
    moving.append(path(`M-${width} 20 L-1 -${r - 6} h2 L${width} 20Z`, hand), box(-width, 13, 2 * width, 9, hand, 1));
    dial.append(moving, circle(0, 0, 12, '#0b0c0f'), circle(0, 0, 9, fine ? glass.steel : '#343638'), circle(0, 0, 5, '#161719'));
  }
  return new Hand(moving, sweep);
}

// The seven bars, cut on the slant so that even a dimly lit 8 is legible.
const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111, 0];
const segments = ['M3 0h19l-4 4H7Z', 'M23 1v18l-2 2-2-2V5Z', 'M23 41V23l-2-2-2 2v14Z', 'M3 42h19l-4-4H7Z',
  'M2 41V23l2-2 2 2v14Z', 'M2 1v18l2 2 2-2V5Z', 'M5 21l2-2h11l2 2-2 2H7Z'];
const figures = masks.map(mask => segments.filter((_, j) => mask & (1 << j)).join(''));
export class Segments {
  private digits: SVGPathElement[] = [];
  private previous = -1;
  constructor(root: SVGElement, x: number, y: number, n: number, height: number, ink: string, private point = false) {
    const g = s('g', { transform: `translate(${x} ${y}) scale(${height / 42}) skewX(-5)` }); root.append(g);
    for (let i = 0; i < n; i++) {
      const offset = 27 * i + (point && i === n - 1 ? 4 : 0);
      const digit = group(offset, 0), lit = path('', ink), dark = path(figures[8], ink);
      dark.setAttribute('opacity', '.075'); digit.append(dark, lit); this.digits.push(lit); g.append(digit);
      if (offset !== i * 27) g.append(circle(offset - 3, 40, 2.2, ink));
    }
  }
  show(value: number) {
    if (value === this.previous) return;
    let old = this.previous; this.previous = value;
    for (let i = this.digits.length - 1; i >= 0; i--) {
      const blank = value === 0 && !this.point && i !== this.digits.length - 1;
      if (old < 0 || value !== old) this.digits[i].setAttribute('d', figures[blank ? 10 : value % 10]);
      value = Math.floor(value / 10); old = Math.floor(old / 10);
    }
  }
}

const slides = Array.from({ length: 101 }, (_, i) => `translateY(-${i * .24}px)`);
const digits = Array.from({ length: 10 }, (_, i) => String(i));
/** The last drum turns continuously. Its neighbour moves only when the 9 starts rolling out of sight. */
export class Drums {
  private wheels: SVGGElement[] = [];
  private numbers: Text[] = [];
  private previous = -1;
  private last = -1;
  constructor(glass: Glass, x: number, y: number, n: number, size: number) {
    const frame = s('g', { transform: `translate(${x} ${y}) scale(${size})` }), w = n * 15, cut = glass.window(-w / 2, -12, w, 24);
    glass.el.append(frame); frame.append(box(-w / 2 - 2, -14, w + 4, 28, '#060708', 2), cut);
    const shade = glass.paint(['#201e1a', '#464039', '#121315']), white = glass.paint(['#888074', '#fff4d7', '#9b8e78']);
    for (let i = 0; i < n; i++) {
      const last = i === 0, dx = w / 2 - 15 * (i + 1), ink = last ? '#181511' : '#fff6e0', drum = s('g');
      const one = label(dx + 7, 0, 22, '0', ink), next = label(dx + 7, 24, 22, '1', ink);
      this.numbers.push(one.firstChild as Text, next.firstChild as Text);
      drum.append(one, next); cut.append(box(dx, -12, 14, 24, last ? white : shade), drum); this.wheels.push(drum);
    }
  }
  show(value: number) {
    // hundredths of a tenth: one hundred steps per turn
    const now = Math.floor(value * 1000 + 1e-7);
    if (now === this.previous) return;
    let n = Math.floor(now / 100), roll = now % 100;
    for (let i = 0; i < this.wheels.length; i++) {
      const d = n % 10, old = this.previous < 0 ? -1 : Math.floor(this.previous / (100 * 10 ** i)) % 10;
      if (d !== old) { this.numbers[2 * i].data = digits[d]; this.numbers[2 * i + 1].data = digits[(d + 1) % 10]; }
      if (roll || this.last || d !== old) this.wheels[i].style.transform = slides[roll];
      if (d !== 9) roll = 0;
      n = Math.floor(n / 10);
      if (this.previous >= 0 && n === Math.floor(this.previous / (1000 * 10 ** i)) && d !== 9 && old !== 9) break;
    }
    this.last = now % 100; this.previous = now;
  }
}
