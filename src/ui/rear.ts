/** Steering on a monster truck. On a phone the lamp is also the switch. */
import { h, s, svg, toggle } from './dom.ts';
import type { HudFrame } from './types.ts';
import type { TouchPad } from './touch.ts';
import { css } from './css.ts';

export const REAR_CSS = css`
.foc-rear { width: 84u; height: 92u; }
.foc-trick-seat .foc-rear { position: absolute; bottom: 111u; right: 10u; border-radius: 19u; background: rgba(8,10,11,.76); padding: 5u; }
.foc-trick-seat .foc-rear:not(.working) { display: none; }
.foc-touch .rear { right: calc(max(52u, env(safe-area-inset-right)) + 312u); }
.foc-touch .rear .foc-rear { width: 64u; height: 68u; }
.foc-touch .rear.working { background: #61460a; border-color: var(--sig); }
.foc-rear .back { color: var(--ink); }
.foc-rear.working .back { color: var(--sig); }
`;

function tyre(x: number, y: number, back: boolean) {
  return s('g', { transform: 'translate(' + x + ' ' + y + ')', class: back ? 'back' : 'front' },
    s('g', { fill: 'currentColor' }, s('rect', { x: -11, y: -17, width: 22, height: 34, rx: 5 }),
      s('path', { fill: 'none', stroke: '#231f19', 'stroke-width': 3, d: 'M-9 -6L0 -10L9 -6M-9 3L0 -1L9 3M-9 12L0 8L9 12' })));
}
export class RearSign {
  private wheels = [tyre(18, 23, false), tyre(82, 23, false), tyre(18, 83, true), tyre(82, 83, true)];
  private icon = svg('0 0 100 106', 'foc-rear',
    s('path', { d: 'M17 23H83M17 83H83M50 23V83', stroke: '#fbf7ea', 'stroke-width': 7 }),
    s('path', { d: 'M50 12L35 28V76L50 92L65 76V28Z', fill: '#fbf7ea' }),
    s('path', { d: 'M40 34H60V46H40ZM40 54H60V73H40Z', fill: '#363b40' }), ...this.wheels);
  private key = h('div', 'round mini rear');
  private front = -1; private back = -1; private on = false;
  constructor(private seat: HTMLElement, pad: TouchPad, six = false) {
    if (six) {
      this.icon.setAttribute('viewBox', '0 0 100 144');
      this.icon.appendChild(s('path', { d: 'M17 121H83M50 83V121', stroke: '#fbf7ea', 'stroke-width': 7 }));
      this.wheels.push(tyre(18, 121, true), tyre(82, 121, true));
      this.icon.append(this.wheels[4], this.wheels[5]);
    }
    this.key.setAttribute('aria-label', 'Rear steering');
    this.key.addEventListener('pointerdown', e => { e.preventDefault(); pad.state.active = pad.state.rearTap = true; });
    pad.el.appendChild(this.key);
  }
  device(touch: boolean) { (touch ? this.key : this.seat).appendChild(this.icon); }
  frame(f: HudFrame) {
    const on = !!f.rear;
    if (this.on !== on) { this.on = on; toggle(this.icon, 'working', on); toggle(this.key, 'working', on); }
    if (!on && !this.front && !this.back) return;
    const wheels = on && f.pose?.wheels;
    // Make eleven degrees visible on the small sign. Use actual wheel angles, including the time taken to come back to centre.
    const front = wheels ? Math.round(-57.3 * wheels[0].steer) : 0, back = wheels ? Math.round(-115 * wheels[2].steer) : 0;
    if (front !== this.front || back !== this.back) {
      this.front = front; this.back = back;
      for (let j = 0; j < this.wheels.length; j++) this.wheels[j].firstElementChild!.setAttribute('transform', 'rotate(' + (j < 2 ? front : this.wheels.length > 4 && j < 4 ? Math.round(.44 * back) : back) + ')');
    }
  }
  remove() { this.icon.remove(); this.key.remove(); }
}
