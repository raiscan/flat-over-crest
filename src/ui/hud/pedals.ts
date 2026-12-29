import { pedalState } from '../../shared/secondwind.ts';
import type { HudFrame } from '../types.ts';
import { type Ctx, padKey } from '../core.ts';
import { css } from '../css.ts';
import { h, s, svg, toggle } from '../dom.ts';

export const PEDAL_CSS = css`
.foc-pedals { position: absolute; inset: 0; border-radius: 20u; background: rgba(8,10,11,.84); color: var(--ink); font-family: 'FOC Cond', sans-serif; }
.foc-pedals .crank { position: absolute; left: 10u; top: 5u; width: 274u; height: 190u; }
.foc-pedals .shoe { position: absolute; left: 49u; top: 59u; width: 72u; height: 82u; color: #97948e; }
.foc-pedals .shoe.right { left: 173u; }
.foc-pedals .shoe.next, .foc-touch .pedal.next { color: var(--sig); border-color: var(--sig); }
.foc-pedals .keys { position: absolute; bottom: 10u; left: 19u; width: 252u; display: flex; justify-content: space-around; }
.foc-pedals .pace { position: absolute; top: 100u; right: 12u; width: 158u; text-align: center; font: 700 87u/1 'FOC Cond', sans-serif; font-variant-numeric: tabular-nums; }
.foc-pedals .pace small { display: block; font-size: 26u; }
.foc-pedals .bag { position: absolute; top: 8u; right: 20u; width: 136u; height: 90u; }
.foc-touch .pedal .shoe { width: 128u; height: 150u; }
.foc-touch .pedal.stop.foot { height: 270u; }
.foc-touch .pedal.foot.on { color: #151515; }
`;

export function shoe(right: boolean) {
  const print = s('g', { transform: right ? 'translate(72) scale(-1 1)' : '' },
    s('path', { d: 'M36 5C17 1 5 15 9 33L20 65C23 81 52 81 54 65L58 30Q59 10 36 5Z', fill: 'currentColor' }),
    s('path', { d: 'M14 32Q30 21 55 24M21 57L53 53M25 36L44 30M26 43L46 37M28 50L47 44', stroke: '#252522', 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none' }));
  return svg('0 0 72 82', right ? 'shoe right' : 'shoe', print);
}

/** The high sole is the one to press. Its colour changes just before it reaches the top. */
export const rightUp = (half: number) => !!(Math.floor(half + .15) % 2);

export class Pedals {
  private left = shoe(false);
  private right = shoe(true);
  private arm = s('line', { x1: 75, x2: 199, stroke: '#ddd8c9', 'stroke-width': 8 });
  private bag = s('ellipse', { cx: 58, cy: 45, rx: 48, ry: 6, fill: '#ff7799', stroke: '#e8547d', 'stroke-width': 4 });
  private keys = h('div', 'keys');
  private speed = document.createTextNode('');
  private last = -1;
  private pressure = -1;
  private kmh = -1;
  readonly el: HTMLElement;
  constructor(private ctx: Ctx, private mph: boolean) {
    this.el = h('div', 'foc-pedals',
      svg('0 0 274 190', 'crank', s('circle', { cx: 137, cy: 95, r: 63, stroke: '#ffffff44', 'stroke-width': 6, fill: 'none' }), this.arm, s('circle', { cx: 137, cy: 95, r: 12, fill: '#151515', stroke: '#ddd8c9', 'stroke-width': 5 })),
      this.left, this.right, this.keys,
      svg('0 0 136 90', 'bag', s('path', { d: 'M91 40L130 33V57L91 50Z', fill: '#eb597e' }), this.bag),
      h('div', 'pace', this.speed, h('small', '', mph ? 'mph' : 'km/h')));
    this.device();
  }
  device() {
    const pad = this.ctx.device === 'gamepad';
    this.keys.replaceChildren(pad ? padKey(this.ctx.signs, 'brake') : h('span', 'foc-key', 'S'), pad ? padKey(this.ctx.signs, 'go') : h('span', 'foc-key', '↑'));
    this.keys.style.display = this.ctx.device === 'touch' ? 'none' : '';
  }
  show(f: HudFrame) {
    const state = pedalState(f.pose?.shed, f.climb?.hill.hill), half = state?.[2] ?? 0, height = Math.round(Math.cos(half * Math.PI) * 49), full = Math.round((state?.[0] ?? 0) * 100), speed = Math.round(Math.abs(f.speed) * (this.mph ? 2.23694 : 3.6));
    if (this.last !== height) {
      this.last = height;
      this.left.style.transform = 'translateY(' + (-height / .82) + '%)'; this.right.style.transform = 'translateY(' + (height / .82) + '%)';
      this.arm.setAttribute('y1', String(95 - height)); this.arm.setAttribute('y2', String(95 + height));
    }
    toggle(this.left, 'next', !rightUp(half)); toggle(this.right, 'next', rightUp(half));
    if (full !== this.pressure) {
      this.pressure = full; this.bag.setAttribute('ry', String(6 + .35 * full)); this.bag.setAttribute('stroke', full >= 90 ? '#ffb800' : '#e8547d');
    }
    if (speed !== this.kmh) { this.kmh = speed; this.speed.data = String(speed); }
  }
}
