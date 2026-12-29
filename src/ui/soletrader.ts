/** The same two prints on the horn button and on the slate in the car. */
import { s } from './dom.ts';
import { box, circle, path } from './hud/dials.ts';

export function footprint(k: number, x: number, y: number, size: number, ink: string) {
  return s('g', { transform: `translate(${x} ${y}) scale(${k * size} ${size}) rotate(12)`, fill: ink },
    path('M-8 15Q-5 8 5 11Q13 13 8 25L7 36C5 47 -7 45 -6 37Q-1 28 -7 23Q-10 20 -8 15Z', ink),
    circle(-7, 5, 4, ink), circle(.5, 3, 2.7, ink), circle(6.5, 4.5, 2.4, ink), circle(11, 8.5, 2, ink), circle(13.5, 13, 1.6, ink));
}

const steps = Array.from({ length: 33 }, (_, i) => `translateY(${i - 16}px)`);
const sea = '#83edce', clay = '#ffa64a', chalk = '#fff5d9';

export class Breath {
  private left = s('g', {}, footprint(-1, 85, 120, 1.9, chalk));
  private right = s('g', {}, footprint(1, 156, 120, 1.9, clay));
  private air: SVGElement[] = [];
  private full = 0;
  private step = -1;
  constructor(el: SVGElement) {
    el.classList.add('feet');
    el.append(path('M28 65L46 37L208 34L224 31L403 33L448 45L461 71V219L445 233L167 230L61 234L31 215Z', '#101c21ee'),
      path('M30 67L45 36L205 32L224 29L406 31L449 44L461 71L444 51L403 39L208 42L49 44Z', '#57726c'),
      s('path', { d: 'M61 65H85a8 8 0 1 0-8-8M54 75H103a9 9 0 1 0-9-9M67 85H89c10 0 8 9 0 7', fill: 'none',
        stroke: chalk, 'stroke-width': 6, 'stroke-linecap': 'round' }), this.left, this.right);
    for (let i = 0; i < 10; i++) {
      const x = 131 + i * 30, bar = box(x, 59, 25, 28, i < 3 ? clay : sea, 5);
      bar.classList.add('breath'); bar.setAttribute('opacity', '0');
      el.append(box(x, 59, 25, 28, '#3b5156', 5), bar); this.air.push(bar);
    }
  }
  show(speed: number, stride: number, breath: number) {
    const n = Math.round(Math.max(0, Math.min(1, breath)) * this.air.length);
    if (n !== this.full) {
      for (let i = Math.min(n, this.full); i < Math.max(n, this.full); i++) this.air[i].setAttribute('opacity', i < n ? '1' : '0');
      this.full = n;
    }
    const step = 16 + Math.round(16 * Math.min(1, Math.abs(speed)) * Math.sin(2 * Math.PI * stride));
    if (step !== this.step) {
      this.left.style.transform = steps[step]; this.right.style.transform = steps[32 - step]; this.step = step;
    }
  }
}
